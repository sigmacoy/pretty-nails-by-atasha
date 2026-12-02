<div align="center"> 

# Pretty Nails by Atasha

*A comprehensive nail salon booking & management system*

![Java](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)
![Maven](https://img.shields.io/badge/Maven-3.9-C71A36?logo=apache-maven&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.4.0-6DB33F?logo=spring-boot&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Next.js](https://img.shields.io/badge/Next.js-14-000000?logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3-06B6D4?logo=tailwind-css&logoColor=white)

---

A full-stack nail salon booking and management system built with **Spring Boot 3.4.0** and **Next.js 14**, featuring customer booking, loyalty programs, service management, gallery showcases, and admin dashboard. Uses **local PostgreSQL** for persistence.

</div>

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Features](#features)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Database Schema](#database-schema)
- [Deployment](#deployment)
- [Testing](#testing)
- [Project Structure](#project-structure)

## Overview

**Pretty Nails by Atasha** is a full-featured full-stack system for a nail salon business. It provides:

**Backend (Spring Boot 3.4.0, Java 21):**
- Customer authentication and profiles (JWT)
- Service catalog with variants (gel, extension, pedicure, cleaning)
- Appointment booking and scheduling with availability checks
- Staff availability management
- Loyalty program with digital stamp cards
- Gallery/portfolio showcase
- Admin dashboard for business management

**Frontend (Next.js 14, React 18, TypeScript, Tailwind CSS):**
- Public site: Home, Services, Gallery, Availability, Booking
- Customer portal: My Bookings, Loyalty Card (with Stamp History), Profile
- Admin portal: Dashboard, Bookings, Services, Availability, Gallery, Loyalty (with Tiers), Customers, Reports, Settings (with General Settings)

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Backend Framework** | Spring Boot 3.4.0 |
| **Language** | Java 21 |
| **Build Tool** | Maven (wrapper included) |
| **Database** | PostgreSQL 16 (local / Docker), H2 (optional `local` profile) |
| **ORM** | Spring Data JPA / Hibernate (`ddl-auto: update`) |
| **Security** | Spring Security + JWT (jjwt 0.12.5) + OAuth2 Client (Google, Facebook) |
| **Validation** | Bean Validation (Hibernate Validator) + zxcvbn |
| **Rate Limiting** | Bucket4j + Caffeine |
| **API Docs** | SpringDoc OpenAPI / Swagger UI 2.6.0 |
| **Utilities** | Lombok |
| **Frontend Framework** | Next.js 14 (App Router) |
| **Frontend Language** | TypeScript (strict) |
| **Styling** | Tailwind CSS |
| **Forms** | React Hook Form + Zod |
| **HTTP Client** | Axios (with JWT interceptors) |
| **Charts** | Recharts |
| **Notifications** | Sonner (toasts) + SSE real-time notifications |
| **Testing** | Spring Boot Test, Spring Security Test, Testcontainers, Jest, React Testing Library |
| **Deployment** | Render (backend), Vercel (frontend), Docker Compose |

### Development Environment
- **IDE**: IntelliJ IDEA / VS Code
- **JDK**: OpenJDK 21
- **Node.js**: 20+ with pnpm
- **PostgreSQL**: 16 (Homebrew on macOS)

## Features

### Authentication & Authorization
- User registration with email/password
- OAuth2 social login (Google, Facebook)
- JWT-based stateless authentication
- Role-based access control (CUSTOMER, ADMIN)
- Secure password encoding (BCrypt) & password policy (zxcvbn, history, HIBP check)
- Custom UserDetailsService implementation
- Profile management (update name, phone, nickname, avatar)
- Password change with current password verification
- Email verification & password reset (SendGrid; mocked in `local` profile)
- Rate limiting on auth endpoints (Bucket4j) & account lockout protection

### Service Management
- CRUD operations for nail services
- Service variants (e.g., "Gel Extension - Small", "Gel Extension - Medium", "Gel Extension - Long")
- Per-variant pricing
- Service categorization (CLEANING, GEL, EXTENSION, PEDICURE, ADDON)
- Public service catalog endpoints

### Booking System
- Multi-step booking flow (Services → Date/Time → Details → Confirm)
- Booking with multiple services, variants, and up to 5 inspiration image uploads
- Time slot validation against staff availability & daily booking limit enforcement
- Max slots per time slot enforcement
- Booking status tracking (PENDING, CONFIRMED, COMPLETED, CANCELLED, NO_SHOW)
- Customer booking history, cancellation, and rescheduling
- Real-time customer notifications via Server-Sent Events (SSE)
- Admin: confirm/cancel, completion checkout modal, no-show marking, booking notes, and user unblock

### Availability Management
- Calendar-based schedule management
- Per-date availability with time ranges
- Max configurable slots per day
- Holiday/block date support
- Public availability query for booking

### Loyalty Program
- Digital loyalty cards per customer (auto-created on registration)
- Stamp collection per completed visit & stamp history view
- Configurable rewards & loyalty tiers
- Automatic stamp issuance on booking completion
- Admin: manual stamp add/remove/reset, card expiry extension

### Gallery/Portfolio
- Image upload and management (local file storage)
- Service category, style, color, and shape tagging
- Customer favorites and view count tracking
- Public gallery endpoints for frontend display
- Active/inactive toggle

### Admin Dashboard
- Real-time stats: customers, bookings, revenue, active loyalty cards
- Booking management with filters, notes, and completion checkout
- Service catalog editor with variants
- Availability scheduler & weekly working hours
- Gallery manager
- Loyalty program & tiers manager (view all cards, manual actions)
- Customer CRM with internal notes and no-show unblocking
- Revenue reports with charts (Recharts)
- Audit logs & salon settings (general settings, loyalty rules, stamp expiry)

## Architecture

```
┌────────────────────────┐     ┌──────────────────────────┐     ┌────────────────────────┐
│    Next.js Frontend    │────>│     Spring Boot API      │────>│       PostgreSQL       │
│  http://localhost:3000 │     │   http://localhost:8080  │     │     localhost:5432     │
│  (Pages, Booking, UI)  │     │    (REST, JWT, Seeder)   │     │                        │
└────────────────────────┘     └──────────────────────────┘     └────────────────────────┘
```

### Package Structure (Backend)
```
com.prettynails
├── config          # Security, CORS, OpenAPI, RateLimit, DataSeeder, WebMvc
├── controller      # REST controllers (API endpoints)
├── dto             # Data Transfer Objects (request/response)
├── entity          # JPA entities (database models)
├── exception       # Custom exceptions and GlobalExceptionHandler
├── repository      # Spring Data JPA repositories
├── security        # JWT, OAuth2, filters, custom UserDetails
├── service         # Business logic layer
├── util            # Shared utilities (e.g., TimeProvider)
└── PrettyNailsApplication.java  # Main entry point
```

## Getting Started

### Prerequisites
- **Java 21+** (`java -version`)
- **Node.js 20+ & pnpm** (`node -v && pnpm -v`)
- **PostgreSQL 16** (`brew install postgresql@16` on macOS)
- **Git**

### Local Development Setup

#### 1. Database (Local PostgreSQL)

```bash
# macOS
brew services start postgresql@16
createdb prettynails

# Linux
sudo systemctl start postgresql
sudo -u postgres createdb prettynails

# Windows (PowerShell)
# PostgreSQL runs as a Windows Service
psql -U postgres -c "CREATE DATABASE prettynails;"
```

#### 2. Backend
```bash
cd backend

# Run backend (default profile = PostgreSQL at localhost:5432/prettynails, user=postgres, password=password)
./mvnw spring-boot:run

# Or override PostgreSQL password if different from "password"
./mvnw spring-boot:run -Dspring-boot.run.arguments="--spring.datasource.password=your_postgres_password"

# Or run with in-memory H2 database (no PostgreSQL required)
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```
Verify: `curl http://localhost:8080/api/services`

#### 3. Frontend (new terminal tab)
```bash
cd frontend
pnpm install
echo 'NEXT_PUBLIC_API_URL=http://localhost:8080/api' > .env.local
pnpm dev
```
Verify: Open `http://localhost:3000`

#### 4. Default Credentials
| Role | Email / Username | Password |
|------|------------------|----------|
| Admin | `admin` | `admin` |
| Customer | Self-registered | Your password |

### Quick Start (2 Terminal Tabs)
```bash
# Tab 1: Backend
cd backend && ./mvnw spring-boot:run

# Tab 2: Frontend
cd frontend && pnpm dev
```

## Configuration

### Backend (`backend/src/main/resources/application.yml`)

```yaml
spring:
  application:
    name: prettynails-backend

  servlet:
    multipart:
      max-file-size: 5MB
      max-request-size: 5MB

  # Configure JVM default timezone for the studio (Asia/Manila)
  jackson:
    timezone: Asia/Manila

  datasource:
    url: jdbc:postgresql://localhost:5432/prettynails
    username: postgres
    password: password
    driver-class-name: org.postgresql.Driver

  jpa:
    hibernate:
      ddl-auto: update
    show-sql: false
    properties:
      hibernate:
        dialect: org.hibernate.dialect.PostgreSQLDialect

  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: true
    baseline-version: 1
    baseline-description: "Initial schema from JPA"

  sql:
    init:
      mode: never

  mail:
    host: smtp.sendgrid.net
    port: 587
    username: apikey
    password: ${SENDGRID_API_KEY}
    properties:
      mail:
        smtp:
          auth: true
          starttls:
            enable: true
          connectiontimeout: 5000
          timeout: 5000
          writetimeout: 5000

jwt:
  secret: ${JWT_SECRET:dev-secret-change-in-production-min-32-chars-for-hs256}
  expiration: ${JWT_EXPIRATION:2592000000}

server:
  port: ${PORT:8080}

app:
  cors:
    allowed-origins: http://localhost:3000,http://localhost:3001,http://localhost:3002
  admin:
    email: ${ADMIN_EMAIL:}
    password: ${ADMIN_PASSWORD:}
    phone: "+639000000000"
  upload:
    dir: uploads
    max-file-size: 5242880
    base-url: ""
  email:
    from-email: ${SENDGRID_FROM_EMAIL:noreply@prettynails.example.com}
    verification-url: http://localhost:3000/verify-email
    reset-url: http://localhost:3000/reset-password
  rate-limit:
    auth:
      requests-per-minute: 10
      requests-per-hour: 100
  password-policy:
    min-length: 8
    min-zxcvbn-score: 1
    history-size: 5
    hibp-check-enabled: true
    hibp-api-url: https://api.pwnedpasswords.com/range/
  cookie:
    secure: false

springdoc:
  api-docs:
    path: /v3/api-docs
    enabled: true
  swagger-ui:
    path: /swagger-ui.html
    enabled: true
    display-request-duration: true
    operations-sorter: method
    tags-sorter: alpha
    oauth:
      use-pkce-with-authorization-code-grant: true
  show-actuator: false
  default-produces-media-type: application/json
  default-consumes-media-type: application/json
  packages-to-scan: com.prettynails.controller

management:
  endpoints:
    web:
      exposure:
        include: health,info
      base-path: /actuator
  endpoint:
    health:
      show-details: when-authorized
  health:
    defaults:
      enabled: true

logging:
  level:
    com.prettynails: DEBUG
```


### Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `DB_PASSWORD` | PostgreSQL password (Docker profile) | Docker only | `postgres` (in `docker-compose.yml`) |
| `JWT_SECRET` | JWT signing key (min 256 bits / 32 chars) | Prod/Docker | (dev default in `application.yml`) |
| `JWT_EXPIRATION` | Token expiry in ms | No | `2592000000` (30 days) |
| `PORT` | Server port | No | `8080` |
| `ADMIN_EMAIL` | Optional extra seeded admin email | No | - |
| `ADMIN_PASSWORD` | Password for `ADMIN_EMAIL` | If `ADMIN_EMAIL` set | - |
| `SENDGRID_API_KEY` | SendGrid API key for emails | No | - |
| `SENDGRID_FROM_EMAIL` | Sender email address | No | `noreply@prettynails.example.com` |
| `GOOGLE_CLIENT_ID` | Google OAuth2 client ID (Docker) | No | - |
| `GOOGLE_CLIENT_SECRET` | Google OAuth2 client secret (Docker) | No | - |
| `FACEBOOK_CLIENT_ID` | Facebook OAuth2 client ID (Docker) | No | - |
| `FACEBOOK_CLIENT_SECRET` | Facebook OAuth2 client secret (Docker) | No | - |

### Frontend (`frontend/.env.local`)
```env
NEXT_PUBLIC_API_URL=http://localhost:8080/api
```

## Database Schema

### Core Entities

| Entity | Description | Key Fields |
|--------|-------------|------------|
| `User` | Customer/admin accounts | id, email, password, role, name, phone, nickname, image, email_verified |
| `Account` | OAuth2 accounts | id, userId, type, provider, tokens |
| `Service` | Nail service definitions | id, name, category, description, basePrice, duration, isActive |
| `ServiceVariant` | Service variations with pricing | id, serviceId, name, price, isActive |
| `Booking` | Customer appointments | id, userId, status, appointmentDate, startTime, endTime, totalPrice, downpayment |
| `BookingService` | Booking-service junction | id, bookingId, serviceId, variantId, quantity, price |
| `BookingNote` | Admin/booking notes | id, bookingId, adminId, content |
| `Payment` | Payment records | id, bookingId, userId, amount, status, method, reference, verifiedAt |
| `Availability` | Salon time slots | id, date, isAvailable, startTime, endTime, maxSlots, note |
| `LoyaltyCard` | Customer loyalty cards | id, userId, stampCount, lastStampAt, expiresAt |
| `LoyaltyStamp` | Individual stamp records | id, cardId, bookingId, earnedAt, source, amount |
| `CustomerNote` | Admin internal notes | id, userId, adminId, content, nickname |
| `Notification` | Customer notifications (SSE) | id, userId, title, message, type, isRead |
| `AuditLog` | Admin action audit trail | id, actorId, action, entityType, entityId, details |
| `Session` | User sessions | id, sessionToken, userId, expires |
| `VerificationToken` | Email verification tokens | id, identifier, token, expires |
| `Gallery` | Portfolio images | id, title, description, imageUrl, category, style, color, shape, viewCount, isActive |
| `GalleryFavorite` | Customer gallery favorites | id, userId, galleryId |
| `Setting` | Key-value settings | id, key (`setting_key`), value (`setting_value`), description |

### Key Relationships
- User 1───* Booking
- User 1───1 LoyaltyCard 1───* LoyaltyStamp
- Booking 1───* BookingService *───1 ServiceVariant
- Service 1───* ServiceVariant
- Booking 1───1 Payment

### Sample Data (`DataSeeder.java` & `data.sql`)
On startup (non-`test` profiles), `DataSeeder` seeds initial data if empty:
- 6 services with variants (BIAB, Extensions, Pedicure, Cleaning, Nail Art, Removal)
- 6 gallery images (`/gallery/sample2.jpg` – `/gallery/sample7.jpg`)
- Default weekly working hours (`weekly_working_hours` setting)
- Default admin user (`admin` / `admin`) + optional configurable admin via `ADMIN_EMAIL` / `ADMIN_PASSWORD`

`data.sql` also contains reference SQL inserts (including loyalty settings), though `spring.sql.init.mode` is set to `never`.

## Deployment

### Backend (Render)
1. Connect repository to Render
2. Create Web Service:
   - Build: `cd backend && ./mvnw clean install -DskipTests`
   - Start: `cd backend && java -jar target/prettynails-backend-*.jar`
3. Set Environment Variables: `DB_PASSWORD`, `JWT_SECRET`, `JWT_EXPIRATION`, `SENDGRID_API_KEY`, `SENDGRID_FROM_EMAIL`
4. Deploy

### Database
- **Local**: PostgreSQL 16
- **Test**: PostgreSQL (testdb)
- **Docker**: PostgreSQL 16-alpine container

### Frontend (Vercel)
1. Import `frontend/` folder as separate project
2. Set `NEXT_PUBLIC_API_URL` to production backend URL
3. Deploy (auto-detects Next.js)

### Docker Deployment
```bash
# Build images
docker compose build

# Run with production environment variables
DB_PASSWORD=yourpassword JWT_SECRET=yoursecret docker compose up -d
```

## Testing

### Backend
```bash
cd backend
./mvnw test                    # Unit + integration tests (uses testdb / Testcontainers)
```

### Frontend
```bash
cd frontend
pnpm type-check                # TypeScript strict check
pnpm lint                      # ESLint check
pnpm build                     # Production build (verifies all routes)
pnpm test                      # Jest unit tests
```

## Project Structure

```
app-dev-capstone/
├── pom.xml                          # Parent POM (optional multi-module)
├── README.md                        # This file
├── how-to-run.md                    # Detailed macOS setup guide
├── .env.example                     # Example environment variables
├── .gitignore                       # Ignore patterns
├── .gitattributes                   # Git LFS/line-endings config
├── .java-version                    # Java version (21)
├── .mvn/wrapper/                    # Maven wrapper
├── docker-compose.yml               # Docker Compose for full stack
├── DIAGRAMS/                        # ERD, class, activity, DB schema, use-case
├── docs/                            # Additional documentation
├── backend/                         # Spring Boot 3.4.0 application
│   ├── pom.xml
│   ├── Dockerfile
│   ├── mvnw / mvnw.cmd
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/com/prettynails/
│   │   │   │   ├── config/          # Security, CORS, OpenAPI, DataSeeder, WebMvc
│   │   │   │   ├── controller/      # REST controllers
│   │   │   │   ├── dto/             # Request/Response DTOs
│   │   │   │   ├── entity/          # JPA entities
│   │   │   │   ├── exception/       # Custom exceptions & GlobalExceptionHandler
│   │   │   │   ├── repository/      # Spring Data repositories
│   │   │   │   ├── security/        # JWT, OAuth2, filters, UserDetails
│   │   │   │   ├── service/         # Business logic
│   │   │   │   ├── util/            # Shared utilities
│   │   │   │   └── PrettyNailsApplication.java
│   │   │   └── resources/
│   │   │       ├── application.yml
│   │   │       ├── application-local.yml
│   │   │       ├── application-docker.yml
│   │   │       ├── data.sql         # Reference seed data
│   │   │       └── db/migration/    # SQL migration scripts
│   │   └── test/                    # Unit & integration tests
│   └── target/                      # Build output (ignored)
└── frontend/                        # Next.js 14 application
    ├── package.json
    ├── pnpm-lock.yaml
    ├── tsconfig.json
    ├── tailwind.config.ts
    ├── next.config.js
    ├── Dockerfile
    ├── .env.local                   # Local env (ignored)
    ├── src/
    │   ├── app/                     # App Router pages
    │   │   ├── (public)/            # Public routes
    │   │   ├── (auth)/              # Auth routes
    │   │   ├── (customer)/          # Customer portal
    │   │   └── (admin)/admin/       # Admin portal
    │   ├── components/              # React components
    │   ├── lib/                     # Utilities, API client, validations
    │   └── hooks/                   # Custom React hooks
    ├── public/                      # Static assets
    └── .next/                       # Build output (ignored)
```