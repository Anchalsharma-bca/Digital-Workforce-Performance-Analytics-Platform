const verifyAdmin = require("./middleware/auth");
const dns = require("node:dns/promises");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const Employee = require("./models/Employee");
const Admin = require("./models/Admin");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Create the first admin account
app.post("/api/admin/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "Name, email and password are required."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must be at least 8 characters."
            });
        }

        // Allow registration only when no admin exists
        const adminCount = await Admin.countDocuments();

        if (adminCount > 0) {
            return res.status(403).json({
                message: "Admin account already exists. Registration disabled."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const admin = await Admin.create({
            name,
            email,
            password: hashedPassword
        });

        res.status(201).json({
            message: "Admin account created successfully.",
            admin: {
                id: admin._id,
                name: admin.name,
                email: admin.email,
                role: admin.role
            }
        });
    } catch (error) {
        res.status(500).json({
            message: "Admin registration failed.",
            error: error.message
        });
    }
});

// Admin login
app.post("/api/admin/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        const admin = await Admin.findOne({
            email: email.toLowerCase().trim()
        });

        if (!admin) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const passwordMatches = await bcrypt.compare(
            password,
            admin.password
        );

        if (!passwordMatches) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                message: "JWT_SECRET is not configured."
            });
        }

        const token = jwt.sign(
            {
                id: admin._id.toString(),
                role: admin.role
            },
            process.env.JWT_SECRET,
            { expiresIn: "2h" }
        );

        res.json({
            message: "Login successful.",
            token,
            admin: {
                id: admin._id,
                name: admin.name,
                email: admin.email,
                role: admin.role
            }
        });
    } catch (error) {
        res.status(500).json({
            message: "Admin login failed.",
            error: error.message
        });
    }
});


// Home route
app.get("/", (req, res) => {
    res.json({
        message: "Digital Workforce Performance Analytics Platform API",
        status: mongoose.connection.readyState === 1
            ? "Database Connected"
            : "Database Disconnected"
    });
});

// Dashboard route
app.get("/api/dashboard", verifyAdmin, async (req, res) => {
    try {
        const totalEmployees = await Employee.countDocuments();

        const stats = await Employee.aggregate([
            {
                $group: {
                    _id: null,
                    averagePerformance: {
                        $avg: "$performanceScore"
                    },
                    productivity: {
                        $avg: "$productivity"
                    },
                    attendanceRate: {
                        $avg: "$attendanceRate"
                    }
                }
            }
        ]);

        const averages = stats.length > 0 ? stats[0] : {};

        res.json({
            totalEmployees,
            averagePerformance: Math.round(
                averages.averagePerformance || 0
            ),
            productivity: Math.round(
                averages.productivity || 0
            ),
            attendanceRate: Math.round(
                averages.attendanceRate || 0
            )
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to load dashboard statistics",
            error: error.message
        });
    }
});

// Department analytics route
app.get("/api/department-analytics", verifyAdmin, async (req, res) => {
    try {
        const departments = await Employee.aggregate([
            {
                $group: {
                    _id: "$department",
                    totalEmployees: { $sum: 1 },
                    averagePerformance: {
                        $avg: "$performanceScore"
                    },
                    averageProductivity: {
                        $avg: "$productivity"
                    },
                    averageAttendance: {
                        $avg: "$attendanceRate"
                    }
                }
            },
            {
                $project: {
                    _id: 0,
                    department: "$_id",
                    totalEmployees: 1,
                    averagePerformance: {
                        $round: [
                            { $ifNull: ["$averagePerformance", 0] },
                            0
                        ]
                    },
                    averageProductivity: {
                        $round: [
                            { $ifNull: ["$averageProductivity", 0] },
                            0
                        ]
                    },
                    averageAttendance: {
                        $round: [
                            { $ifNull: ["$averageAttendance", 0] },
                            0
                        ]
                    }
                }
            },
            {
                $sort: { department: 1 }
            }
        ]);

        res.json(departments);
    } catch (error) {
        res.status(500).json({
            message: "Failed to load department analytics",
            error: error.message
        });
    }
});

// Get all employees
app.get("/api/employees", verifyAdmin, async (req, res) => {
    try {
        const employees = await Employee.find().sort({
            createdAt: -1
        });

        res.json(employees);
    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch employees",
            error: error.message
        });
    }
});

// Add a new employee
app.post("/api/employees", verifyAdmin, async (req, res) => {
    try {
        const employee = new Employee(req.body);
        const savedEmployee = await employee.save();

        res.status(201).json({
            message: "Employee added successfully",
            employee: savedEmployee
        });
    } catch (error) {
        const statusCode = error.code === 11000 ? 409 : 400;

        res.status(statusCode).json({
            message: error.code === 11000
                ? "An employee with this email already exists"
                : "Failed to add employee",
            error: error.message
        });
    }
});

// Delete an employee
app.delete("/api/employees/:id", verifyAdmin, async (req, res) => {
    try {
        const deletedEmployee = await Employee.findByIdAndDelete(
            req.params.id
        );

        if (!deletedEmployee) {
            return res.status(404).json({
                message: "Employee not found."
            });
        }

        res.json({
            message: "Employee deleted successfully."
        });
    } catch (error) {
        res.status(400).json({
            message: "Could not delete employee.",
            error: error.message
        });
    }
});

// Update an employee
app.put("/api/employees/:id", verifyAdmin, async (req, res) => {
    try {
        const updatedEmployee = await Employee.findByIdAndUpdate(
            req.params.id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedEmployee) {
            return res.status(404).json({
                message: "Employee not found."
            });
        }

        res.json({
            message: "Employee updated successfully.",
            employee: updatedEmployee
        });
    } catch (error) {
        const statusCode = error.code === 11000 ? 409 : 400;

        res.status(statusCode).json({
            message: error.code === 11000
                ? "An employee with this email already exists."
                : "Could not update employee.",
            error: error.message
        });
    }
});

// Connect to MongoDB and start server
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB Connected Successfully!");

        app.listen(PORT, () => {
            console.log(`Server running at http://localhost:${PORT}`);
        });
    })
    .catch((error) => {
        console.error(
            "MongoDB connection failed:",
            error.message
        );
    });
