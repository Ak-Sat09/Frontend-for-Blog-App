import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import Login from "./components/Login";
import Register from "./components/Register";
import Navbar from "./components/Navbar";
import { CodeLogin, ForgotPassword, ResetPassword, VerifyEmail, VerifyEmailBanner } from "./components/AccountPages";

import BlogList from "./pages/BlogsList";
import BlogDetail from "./pages/BlogDetails";
import CreateBlog from "./pages/CreateBlog";

import { isAuthenticated } from "./utils/auth";
import Portfolio from "./portfolio/Portfolio";

import Email from "./Email/Main.jsx";

function App() {
  return (
    <>
      <Navbar />
      <VerifyEmailBanner />

      <Routes>
        {/* Default */}
        <Route path="/" element={<Navigate to="/blogs" />} />

        {/* Auth Routes */}
        <Route
          path="/login"
          element={isAuthenticated() ? <Navigate to="/blogs" /> : <Login />}
        />
        <Route
          path="/register"
          element={isAuthenticated() ? <Navigate to="/blogs" /> : <Register />}
        />

        <Route
          path="/login/code"
          element={isAuthenticated() ? <Navigate to="/blogs" /> : <CodeLogin />}
        />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />

        {/* Public Blog Routes */}
        <Route path="/blogs" element={<BlogList />} />
        <Route path="/blogs/:id" element={<BlogDetail />} />

        {/* Protected Route */}
        <Route
          path="/create"
          element={isAuthenticated() ? <CreateBlog /> : <Navigate to="/login" />}
        />

        {/* Portfolio */}
        <Route path="/portfolio" element={<Portfolio />} />

        <Route path="/email" element={<Email/>} />


        {/* 404 */}
        <Route path="*" element={<h2>404 - Page Not Found</h2>} />
      </Routes>
    </>
  );
}

export default App;
