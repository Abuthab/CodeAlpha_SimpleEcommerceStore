# CodeAlpha Simple E-commerce Store

Full Stack Development Internship — **Task 1: Simple E-commerce Store**

A complete basic e-commerce web application with product listings, product
details, shopping cart, user registration/login and order processing.

## Features

- Product listing with search and category filters
- Product details page
- Shopping cart with quantity controls
- User registration and login
- Secure password hashing (Node.js `crypto.scrypt`)
- Order placement with delivery address
- My Orders page with order history
- Stock checking and automatic stock reduction after an order
- SQLite database for products, users, sessions and orders
- Responsive design for mobile and desktop

## Tech Stack

- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** SQLite (built-in `node:sqlite`, no separate database server needed)

## Project Structure

```text
CodeAlpha_SimpleEcommerceStore/
├── public/
│   ├── index.html      # Main page
│   ├── styles.css      # Styling
│   └── app.js          # Frontend logic
├── data/               # SQLite database is created here at runtime
├── server.js           # Express server and REST APIs
├── package.json
└── README.md
```

## How to Run

Requirements: Node.js 22.5 or newer.

```bash
npm install
npm start
```

Then open:

```text
http://localhost:3000
```

## How to Use

1. Browse or search for products on the home page.
2. Click **Details** to see a product details page.
3. Click **Add to Cart** and open the cart.
4. Click **Login** and create an account, or login with an existing account.
5. Enter a delivery address in the cart and click **Place Order**.
6. Click **My Orders** to see your placed orders.

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/products` | List products, supports `search` and `category` |
| GET | `/api/products/:id` | Get one product |
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get the logged-in user |
| POST | `/api/orders` | Place an order (login required) |
| GET | `/api/orders` | List my orders (login required) |

## Database Tables

- `users` — registered users
- `sessions` — login sessions
- `products` — product catalogue and stock
- `orders` — placed orders
- `order_items` — products inside each order

The database file `data/store.db` is created automatically when the server
starts for the first time, and sample products are inserted automatically.
