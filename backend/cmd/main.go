package main

import (
	"encoding/json"
	"log"
	"net/http"
	"sync"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin:     func(r *http.Request) bool { return true },
}

type Message struct {
	Type    string   `json:"type"` // "chat", "private", "system", "users"
	From    string   `json:"from"`
	To      string   `json:"to"` // "all" or specific nickname
	Content string   `json:"content"`
	Users   []string `json:"users,omitempty"`
}

type Client struct {
	conn     *websocket.Conn
	send     chan Message
	nickname string
}

type ChatRoom struct {
	clients    *sync.Map
	messages   chan Message
	register   chan *Client
	unregister chan *Client
}

func NewChatRoom() *ChatRoom {
	return &ChatRoom{
		clients:    &sync.Map{},
		messages:   make(chan Message, 256),
		register:   make(chan *Client),
		unregister: make(chan *Client),
	}
}

func (cr *ChatRoom) broadcastUserList() {
	var users []string
	cr.clients.Range(func(key, value interface{}) bool {
		users = append(users, key.(string))
		return true
	})

	msg := Message{
		Type:  "users",
		From:  "system",
		To:    "all",
		Users: users,
	}
	cr.messages <- msg
}

func (cr *ChatRoom) Run() {
	for {
		select {
		case client := <-cr.register:
			cr.clients.Store(client.nickname, client)
			cr.messages <- Message{
				Type:    "system",
				From:    "system",
				To:      "all",
				Content: client.nickname + " joined! 🎉",
			}
			cr.broadcastUserList()

		case client := <-cr.unregister:
			if _, ok := cr.clients.Load(client.nickname); ok {
				cr.clients.Delete(client.nickname)
				cr.messages <- Message{
					Type:    "system",
					From:    "system",
					To:      "all",
					Content: client.nickname + " left. 👋",
				}
				cr.broadcastUserList()
			}

		case msg := <-cr.messages:
			if msg.To == "all" {
				// Broadcast to everyone
				cr.clients.Range(func(key, value interface{}) bool {
					client := value.(*Client)
					select {
					case client.send <- msg:
					default:
						close(client.send)
						cr.clients.Delete(key)
					}
					return true
				})
			} else {
				// Private message
				// Also send to the sender so they can see it in their chat
				if senderValue, ok := cr.clients.Load(msg.From); ok {
					sender := senderValue.(*Client)
					select {
					case sender.send <- msg:
					default:
						// Handle error
					}
				}

				// Send to recipient
				if recipientValue, ok := cr.clients.Load(msg.To); ok {
					recipient := recipientValue.(*Client)
					select {
					case recipient.send <- msg:
					default:
						close(recipient.send)
						cr.clients.Delete(msg.To)
					}
				}
			}
		}
	}
}

func (cr *ChatRoom) HandleWebSocket(c *gin.Context) {
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		log.Println("Upgrade error:", err)
		return
	}

	nickname := c.Query("nickname")
	if nickname == "" {
		nickname = "Anonymous"
	}

	client := &Client{conn: conn, send: make(chan Message, 256), nickname: nickname}
	cr.register <- client

	go client.write()
	go client.read(cr)
}

func (c *Client) write() {
	defer c.conn.Close()
	for msg := range c.send {
		if err := c.conn.WriteJSON(msg); err != nil {
			log.Println("Write error:", err)
			return
		}
	}
}

func (c *Client) read(cr *ChatRoom) {
	defer func() {
		cr.unregister <- c
		c.conn.Close()
	}()
	for {
		_, blob, err := c.conn.ReadMessage()
		if err != nil {
			log.Println("Read error:", err)
			return
		}

		var msg Message
		if err := json.Unmarshal(blob, &msg); err != nil {
			log.Println("Unmarshal error:", err)
			continue
		}

		msg.From = c.nickname // Ensure sender is correct
		cr.messages <- msg
	}
}

func main() {
	chatRoom := NewChatRoom()
	go chatRoom.Run()

	r := gin.Default()
	r.GET("/ws", chatRoom.HandleWebSocket)
	r.Run(":8080")
}
