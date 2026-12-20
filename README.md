# X-laptop

Full-stack e-commerce platform for buying and managing laptops, built with the MERN stack and TypeScript. Features a public API for customers and a server-rendered admin dashboard for shop management.

## Features

### Customer-Facing

- **Product catalog** — Browse laptops with filtering by brand, category, RAM, and storage
- **Search** — Keyword search across product names
- **Product detail** — View full product info with images
- **User authentication** — Signup, login, logout via session-based auth
- **Profile management** — Update profile image and details
- **Order management** — Create orders, view order history, update order status
- **Like system** — Like/favorite products
- **Reviews & ratings** — Leave and view product reviews
- **Top users** — View top-rated community members

### Admin Dashboard (SSR)

- **Shop authentication** — Separate admin signup/login with session management
- **Product management** — Create new products with multi-image upload (up to 5), view all products, update product status
- **User management** — View all registered users, update user statuses
- **Home overview** — Dashboard landing page

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Language** | TypeScript |
| **Runtime** | Node.js |
| **Framework** | Express.js |
| **Database** | PostgreSQL + Prisma ORM |
| **Session Store** | PostgreSQL (connect-pg-simple) |
| **Template Engine** | EJS (admin dashboard) |
| **File Upload** | Multer |
| **Auth** | JWT + express-session + bcryptjs |
| **HTTP Logging** | Morgan |
| **CORS** | cors middleware |
| **Testing** | Jest + Supertest |

## Project Structure

```
X-laptop/
├── src/
│   ├── controllers/          # Request handlers
│   │   ├── item.controller.ts    # Product CRUD
│   │   ├── member.controller.ts  # User auth & profile
│   │   ├── order.controller.ts   # Order management
│   │   └── shop.controller.ts    # Admin dashboard views
│   ├── models/               # Business logic / services
│   │   ├── Auth.service.ts       # JWT token management
│   │   ├── Item.service.ts       # Product queries
│   │   ├── Member.service.ts     # User operations
│   │   ├── Order.service.ts      # Order processing
│   │   └── View.service.ts       # View/visit tracking
│   ├── libs/
│   │   ├── enums/                # TypeScript enums
│   │   │   ├── item.enum.ts          # Laptop brand, category, status
│   │   │   ├── member.enum.ts        # Member type, status
│   │   │   ├── order.enum.ts         # Order status
│   │   │   └── view.enum.ts          # View categories
│   │   ├── types/                # TypeScript type definitions
│   │   │   ├── common.ts             # Generic types
│   │   │   ├── item.ts               # Product types & interfaces
│   │   │   ├── member.ts             # Member request types
│   │   │   └── order.ts              # Order types
│   │   ├── utils/                # Utilities
│   │   │   └── uploader.ts           # Multer file upload config
│   │   ├── Errors.ts             # Custom error classes
│   │   ├── prisma.ts             # Shared Prisma client (adds `_id`, hides passwords)
│   │   └── config.ts             # App configuration
│   ├── views/                # EJS templates (admin SSR)
│   │   ├── home.ejs
│   │   ├── items.ejs
│   │   ├── login.ejs
│   │   ├── signup.ejs
│   │   └── users.ejs
│   ├── public/               # Static assets
│   ├── router.ts             # Customer API routes
│   ├── router-admin.ts       # Admin dashboard routes
│   ├── app.ts                # Express app setup
│   └── server.ts             # Entry point
├── prisma/
│   ├── schema.prisma         # Database tables, enums and relations
│   └── migrations/           # SQL migrations (applied with `prisma migrate`)
├── scripts/
│   ├── local-postgres.ts     # `npm run db:local`: PostgreSQL with nothing to install
│   └── seed.ts               # `npm run seed`: sample laptops and customers
├── test/                     # Jest setup: a throwaway test database
├── uploads/                  # Uploaded files (gitignored)
├── src/__tests__/            # Jest test suites (run against PostgreSQL)
├── .env                      # Environment variables (gitignored)
├── prisma.config.ts          # Prisma CLI settings (reads DATABASE_URL)
├── jest.config.ts
├── tsconfig.json
└── package.json
```

## API Endpoints

### Public API (`/`)

#### Members

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/member/signup` | No | Register a new user |
| POST | `/member/login` | No | Authenticate user |
| POST | `/member/logout` | Yes | Log out current user |
| GET | `/member/detail` | Yes | Get current user profile |
| POST | `/member/update` | Yes | Update profile (with image upload) |
| GET | `/member/top-users` | No | Get top-rated users |

#### Items

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/item/all` | No | List all products (with pagination & filters) |
| GET | `/item/:id` | Optional | Get single product details |

#### Orders

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/order/create` | Yes | Create a new order |
| GET | `/order/all` | Yes | Get current user's orders |
| POST | `/order/update` | Yes | Update an order |

### Admin Dashboard (`/admin`)

#### Shop Auth

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/admin/login` | No | Show login page |
| POST | `/admin/login` | No | Process admin login |
| GET | `/admin/signup` | No | Show signup page |
| POST | `/admin/signup` | No | Process admin signup (with image) |
| GET | `/admin/logout` | Yes | Log out admin |

#### Products

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/admin/item/all` | Shop | View all products (SSR) |
| POST | `/admin/item/create` | Shop | Create product (multipart, up to 5 images) |
| POST | `/admin/item/update` | Shop | Update product status |

#### Users

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/admin/user/all` | Shop | View all users (SSR) |
| POST | `/admin/user/update` | Shop | Update user status |

## Getting Started

Production deployment guide:

- See [docs/VPS_DEPLOYMENT.md](./docs/VPS_DEPLOYMENT.md) for separate frontend/backend VPS deployment.

### Prerequisites

- Node.js 18+
- PostgreSQL 14+ (local, Docker or a hosted provider)

### Installation

1. **Clone the repository**

```bash
git clone https://github.com/Xushnudbek76/X-laptop.git
cd X-laptop
```

2. **Install dependencies**

```bash
npm install
```

This also generates the Prisma client (`src/generated/prisma`, not committed).

3. **Start PostgreSQL**

If PostgreSQL isn't installed, run one from the project, with nothing to install, and leave it running in its own terminal:

```bash
npm run db:local
```

It keeps its data in `.postgres/` (gitignored) and listens on port 5432. Postgres.app, Homebrew or Docker work just as well.

4. **Set up environment variables**

Create a `.env` file in the root directory:

```env
PORT=3003
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/x_laptop
SECRET_TOKEN=your-secret-token-here
SESSION_SECRET=your-session-secret-here
```

5. **Create the tables, and add sample data if you want it**

```bash
npm run db:deploy
npm run seed
```

6. **Start the development server**

```bash
npm run start:dev
```

The application will be available at:
- **API**: `http://localhost:3003`
- **Admin Dashboard**: `http://localhost:3003/admin` (the first visit to `/admin/signup` creates the shop account)

### Database changes

Edit `prisma/schema.prisma`, then create and apply a migration:

```bash
npm run db:migrate -- --name describe-the-change
```

Commit the new folder in `prisma/migrations`. On Heroku the `release` step in the `Procfile` applies new migrations (`prisma migrate deploy`) before each release starts; the Docker image does the same when it starts. `npm run db:studio` opens Prisma Studio to browse the data.

Ids are 24-character hex strings (the same format as MongoDB ObjectIds), and every record in the API also has `_id`, so the frontend reads them as before.

### Build for Production

```bash
npm run build
npm start
```

### Run Tests

```bash
npm test
```

The tests use a real PostgreSQL database: Jest starts a throwaway one (from `embedded-postgres`) and stops it afterwards, so nothing needs to be running. To use your own server instead, set `TEST_DATABASE_URL` to an empty database; its tables are emptied by the tests.

## Data Models

The full definition, with every column, enum and index, is in [`prisma/schema.prisma`](./prisma/schema.prisma).

| Table | Holds |
|-------|-------|
| `members` | Customers (USER) and the shop admin (SHOP): nickname, phone, bcrypt password, points, saved addresses |
| `laptops` | Products: brand, category, specs, USD price, stock, photos, view count |
| `orders` | Orders in KRW: payment method and status, delivery or store pickup, customer details, status history |
| `order_items` | Order lines: laptop, quantity, unit price charged |
| `reviews` | One review per member per laptop, with a verified-purchase flag |
| `wishlists` | Laptops a member saved |
| `views` | One row per member per laptop viewed, so view counts go up once per member |
| `inquiries` | Messages from the Help page's contact form |
| `session` | Admin login sessions (connect-pg-simple) |

## User Roles

| Role | Description |
|------|-------------|
| **USER** | Regular customer — can browse, order, review, like |
| **SHOP** | Admin — full access to dashboard, product & user management |

## Product Statuses

| Status | Description |
|--------|-------------|
| PAUSE | Draft/unpublished |
| PROCESS | Active/available |
| DELETE | Soft-deleted |
| SOLD_OUT | Out of stock |

## License

ISC

## Author

Xushnudbek (HAMILTON)

## Repository

https://github.com/Xushnudbek76/X-laptop
