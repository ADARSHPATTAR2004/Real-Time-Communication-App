import {
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Home from "./pages/Home";
import Meeting from "./pages/Meeting";

/* =========================================================
   CHECK USER AUTHENTICATION
========================================================= */

function isUserAuthenticated() {
  const token = localStorage.getItem(
    "communication_token"
  );

  const user = localStorage.getItem(
    "communication_user"
  );

  return Boolean(token && user);
}

/* =========================================================
   PROTECTED ROUTE
========================================================= */

function ProtectedRoute({ children }) {
  if (!isUserAuthenticated()) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  return children;
}

/* =========================================================
   PUBLIC ROUTE
========================================================= */

function PublicRoute({ children }) {
  if (isUserAuthenticated()) {
    return (
      <Navigate
        to="/home"
        replace
      />
    );
  }

  return children;
}

/* =========================================================
   APPLICATION
========================================================= */

function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />

      <Route
        path="/register"
        element={
          <PublicRoute>
            <Register />
          </PublicRoute>
        }
      />

      <Route
        path="/home"
        element={
          <ProtectedRoute>
            <Home />
          </ProtectedRoute>
        }
      />

      <Route
        path="/meeting/:roomId"
        element={
          <ProtectedRoute>
            <Meeting />
          </ProtectedRoute>
        }
      />

      <Route
        path="/"
        element={
          <Navigate
            to={
              isUserAuthenticated()
                ? "/home"
                : "/login"
            }
            replace
          />
        }
      />

      <Route
        path="*"
        element={
          <Navigate
            to={
              isUserAuthenticated()
                ? "/home"
                : "/login"
            }
            replace
          />
        }
      />
    </Routes>
  );
}

export default App;