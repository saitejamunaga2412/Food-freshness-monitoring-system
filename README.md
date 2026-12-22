# FreshDetect — AI-Powered Food Freshness Monitoring System

FreshDetect is an AI-powered food freshness monitoring system designed to help users assess food freshness through image analysis, manage food inventory, and maintain a history of previous freshness scans.

The application combines deep learning-based image analysis with a full-stack web application to provide an integrated food monitoring experience.

## Key Features

### AI Food Analysis
- Upload food images for freshness analysis.
- Analyze food images using trained deep learning models.
- Display freshness classification and analysis results.
- View model confidence and freshness scores separately.

### User Authentication
- User registration and login.
- JWT-based authentication.
- Password hashing using bcryptjs.
- Protected application routes.
- User-specific data access.

### Dashboard
- View food monitoring information.
- Access recent scan activity.
- Monitor inventory information.

### Food Inventory Management
- Add and manage food inventory.
- Maintain individual user inventory records.
- Track food items through the application.

### Scan History
- Save previous food analysis records.
- Review earlier scan results.
- Maintain user-specific scan history.

### Modern User Interface
- Responsive React interface.
- Dedicated landing, login, registration, dashboard, scanner, inventory and profile pages.
- Motion-based UI animations.
- Charts and visual data presentation.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite 8 |
| Routing | React Router 7 |
| Styling and UI | CSS, Motion, Lucide React |
| Charts | Recharts |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| ML API | Python, FastAPI, Uvicorn |
| Deep Learning | TensorFlow 2.20.0, Keras |
| Image Processing | OpenCV, Pillow, NumPy |
| HTTP Communication | Axios |

## System Architecture

FreshDetect consists of three main application services:

```text
                 USER
                   |
                   v
          REACT FRONTEND
             (Vite)
                   |
                   v
          NODE.JS BACKEND
             (Express)
              /      \
             /        \
            v          v
       MONGODB     PYTHON ML API
       DATABASE      (FastAPI)
                         |
                         v
                  TENSORFLOW MODELS
                         |
                         v
                  ANALYSIS RESULTS
                         |
                         v
                  NODE.JS BACKEND
                         |
                         v
                   REACT FRONTEND
```

### Application Components

1. **Frontend:** Handles user interaction, authentication interfaces, image uploads, dashboards and inventory management.
2. **Backend:** Handles authentication, API requests, database operations and communication with the ML service.
3. **ML Service:** Processes uploaded food images and generates prediction results using trained models.
4. **MongoDB:** Stores user information, food inventory and scan history.

## Project Structure

```text
Food-freshness_project/
│
├── backend/
│   ├── middleware/
│   │   └── auth.js
│   ├── models/
│   │   ├── FoodItem.js
│   │   ├── ScanHistory.js
│   │   └── User.js
│   ├── routes/
│   │   ├── analysis.js
│   │   ├── auth.js
│   │   └── inventory.js
│   ├── server.js
│   ├── package.json
│   └── .env
│
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── package.json
│   └── README.md
│
├── Image Analysis & Freshness/
│   ├── main.py
│   ├── engine.py
│   ├── fresh_detect_model.keras
│   ├── food_recognition_model.keras
│   ├── class_names.json
│   ├── food_classes.json
│   ├── freshness_classes.json
│   ├── requirements.txt
│   └── training scripts
│
├── docker-compose.yml
├── render.yaml
└── README.md
```

## Prerequisites

Install the following before running the project:

- Git
- Node.js and npm
- Python 3.11 or a compatible version supported by the ML dependencies
- MongoDB
- Visual Studio Code (recommended)

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/saitejamunaga2412/Food-freshness-monitoring-system.git
cd Food-freshness-monitoring-system
```

### 2. Configure MongoDB

Make sure MongoDB is installed and running.

For local MongoDB, the connection URI generally follows this format:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/freshdetect
```

### 3. Configure the Backend

Navigate to the backend directory:

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` directory:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/freshdetect
JWT_SECRET=replace_with_a_secure_random_secret
PYTHON_API_URL=http://127.0.0.1:8000
CORS_ORIGIN=http://localhost:5173
```

Use a secure, unique JWT secret. Never commit actual credentials.

### 4. Configure the Python ML Service

Navigate to the ML directory:

```bash
cd "Image Analysis & Freshness"
```

Create and activate a virtual environment:

```bash
python -m venv .venv
```

Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

### 5. Configure the Frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the frontend directory:

```env
VITE_API_URL=http://localhost:5000
```

## Running the Application

FreshDetect requires three services to run simultaneously.

### Terminal 1 — Python ML Service

```powershell
cd "Image Analysis & Freshness"

.\.venv\Scripts\Activate.ps1

python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

### Terminal 2 — Node.js Backend

```powershell
cd backend

node server.js
```

Backend default URL:

```text
http://localhost:5000
```

### Terminal 3 — React Frontend

```powershell
cd frontend

npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

Open the frontend URL in your browser to access FreshDetect.

## API Overview

| API Endpoint | Description |
|---|---|
| `/api/health` | Backend and database health check |
| `/api/auth` | Authentication operations |
| `/api/inventory` | Food inventory operations |
| `/api/analysis` | Food image analysis operations |

The exact HTTP methods and request payloads are defined in the corresponding backend route files.

## Testing

### Frontend Lint

```bash
cd frontend
npm run lint
```

### Frontend Production Build

```bash
npm run build
```

### Python ML Tests

```bash
cd "Image Analysis & Freshness"

python -m pytest
```

## Environment Variables

| Variable | Location | Purpose |
|---|---|---|
| `PORT` | Backend | Backend server port |
| `MONGODB_URI` | Backend | MongoDB connection string |
| `JWT_SECRET` | Backend | Authentication signing secret |
| `PYTHON_API_URL` | Backend | Python ML API URL |
| `CORS_ORIGIN` | Backend | Allowed frontend origins |
| `NODE_ENV` | Backend | Application environment |
| `VITE_API_URL` | Frontend | Backend API base URL |

Do not commit `.env` files, passwords, database credentials or authentication secrets.

## Screenshots

Add application screenshots here to demonstrate the interface.

Suggested screenshots:

- Landing Page
- Login and Registration
- Dashboard
- Food Freshness Scanner
- Classification Results
- Inventory Management
- User Profile

## Future Improvements

- Improve food freshness prediction accuracy.
- Expand supported food categories.
- Add advanced inventory insights.
- Improve model evaluation and performance.
- Enhance deployment and monitoring.
- Introduce additional food storage and freshness recommendations.

## Contributing

Contributions and improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Test the changes.
5. Submit a Pull Request.

## License

See the repository for license information.