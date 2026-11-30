# CrewGrid – Workforce Operations Platform

CrewGrid is a workforce operations platform designed to simplify employee management, team allocation, shift scheduling, and roster planning across multiple brands and business processes.

It provides a centralized system for managing workforce availability, monitoring staffing coverage, identifying scheduling conflicts, and coordinating roster changes through role-based access.

## Features

### Workforce Management
- Employee management and availability tracking
- Brand and business process management
- Pod and team allocation
- Assignment management

### Roster Management
- Configurable shift scheduling
- Automated roster generation
- Employee allocation and eligibility validation
- Staffing coverage monitoring
- Roster entry management

### Scheduling & Conflict Management
- Scheduling rules and operating configurations
- Roster conflict detection
- Availability requests and approvals
- Roster change requests
- Replacement candidate identification
- Replacement plan evaluation and approval

### Access Control
- Role-based access control
- Protected API endpoints
- Authentication and authorization
- Separate dashboards for administrators, pod leads, and employees

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| API Communication | Axios |
| Icons | Lucide React |

## Project Structure

```text
CrewGrid/
│
├── Backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── scripts/
│   │   ├── services/
│   │   ├── tests/
│   │   └── utils/
│   ├── .env.example
│   └── package.json
│
├── Frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   └── styles/
│   ├── .env.example
│   └── package.json
│
└── .gitignore
```

## Getting Started

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- MongoDB Atlas account or a local MongoDB instance
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/UmeshJhurke1815/CrewGrid.git
cd CrewGrid
```

### 2. Backend Setup

```bash
cd Backend
npm install
```

Create a `.env` file using the provided example:

```bash
copy .env.example .env
```

Configure the required environment variables in `Backend/.env`, including your MongoDB connection string and authentication secrets.

Start the backend using the development script defined in `Backend/package.json`.

### 3. Frontend Setup

Open another terminal:

```bash
cd Frontend
npm install
```

Create the frontend environment file:

```bash
copy .env.example .env
```

Configure the required frontend environment variables.

Start the frontend:

```bash
npm run dev
```

Open the local URL displayed in your terminal.

## API Documentation

Backend API documentation is available here:

`Backend/API_REFERENCE.md`

It contains the API reference for integrating the frontend with the backend.

## Testing

The backend includes automated tests covering:

- Authentication and authorization
- Employee and assignment management
- Brand, process, and pod validation
- Roster generation and validation
- Availability management
- Conflict detection
- Roster change and replacement workflows

## Security

- Environment variables are excluded from version control.
- Passwords are hashed before storage.
- Protected endpoints use authentication middleware.
- Role-based authorization controls access to restricted operations.

Never commit your actual `.env` files, database credentials, or authentication secrets.

## Future Improvements

- Advanced workforce analytics
- Enhanced roster optimization
- Real-time scheduling updates
- Reporting and export capabilities
- Deployment and production monitoring

## Author

**Umesh Jhurke**

GitHub: [@UmeshJhurke1815](https://github.com/UmeshJhurke1815)

---

*CrewGrid – Simplifying Workforce Operations.*
