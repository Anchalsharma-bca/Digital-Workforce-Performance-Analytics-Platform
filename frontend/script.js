const API_URL = "https://digital-workforce-performance-analytics.onrender.com/api/dashboard";
const adminToken = sessionStorage.getItem("adminToken");

if (!adminToken) {
    window.location.href = "admin-login.html";
}
let performanceChartInstance = null;
let workforceChartInstance = null;

async function loadDashboard() {
    const statusElement = document.getElementById("connectionStatus");

    try {
        const response = await fetch(API_URL, {
    headers: {
        "Authorization": `Bearer ${adminToken}`
    }
});

        if (!response.ok) {
            throw new Error("Backend returned an error.");
        }

        const data = await response.json();

        document.getElementById("totalEmployees").textContent =
            data.totalEmployees;

        document.getElementById("averagePerformance").textContent =
            data.averagePerformance + "%";

        document.getElementById("productivity").textContent =
            data.productivity + "%";

        document.getElementById("attendanceRate").textContent =
            data.attendanceRate + "%";

        statusElement.textContent =
            "Connected successfully to the backend API.";

        statusElement.classList.remove("error");

        createCharts(data);

    } catch (error) {
        console.error("Dashboard loading error:", error);

        statusElement.textContent =
            "Could not connect to the backend. Make sure the backend server is running.";

        statusElement.classList.add("error");
    }
}

function createCharts(data) {
    const performanceCanvas =
        document.getElementById("performanceChart");

    const workforceCanvas =
        document.getElementById("workforceChart");

    // Destroy old charts before creating updated ones
    if (performanceChartInstance) {
        performanceChartInstance.destroy();
    }

    if (workforceChartInstance) {
        workforceChartInstance.destroy();
    }

    // Performance, productivity and attendance chart
    performanceChartInstance = new Chart(performanceCanvas, {
        type: "bar",

        data: {
            labels: [
                "Performance",
                "Productivity",
                "Attendance"
            ],

            datasets: [{
                label: "Score (%)",

                data: [
                    data.averagePerformance,
                    data.productivity,
                    data.attendanceRate
                ],

                backgroundColor: [
                    "#5269c9",
                    "#43a68b",
                    "#efa94a"
                ],

                borderRadius: 7
            }]
        },

        options: {
            responsive: true,

            scales: {
                y: {
                    beginAtZero: true,
                    max: 100
                }
            }
        }
    });

    // Productivity chart
    workforceChartInstance = new Chart(workforceCanvas, {
        type: "doughnut",

        data: {
            labels: [
                "Productivity",
                "Remaining"
            ],

            datasets: [{
                data: [
                    data.productivity,
                    Math.max(0, 100 - data.productivity)
                ],

                backgroundColor: [
                    "#5269c9",
                    "#e7eaf2"
                ],

                borderWidth: 0
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: true
        }
    });
}

// Load dashboard when the page opens
loadDashboard();
async function loadDepartmentAnalytics() {
    const tableBody = document.getElementById("departmentTableBody");

    try {
        const response = await fetch(
    "http://localhost:5000/api/department-analytics",
    {
        headers: {
            "Authorization": `Bearer ${adminToken}`
        }
    }
);

        if (!response.ok) {
            throw new Error("Could not load department analytics.");
        }

        const departments = await response.json();

        tableBody.replaceChildren();

        if (departments.length === 0) {
            const row = tableBody.insertRow();
            const cell = row.insertCell();

            cell.colSpan = 5;
            cell.textContent = "No department data available yet.";

            return;
        }

        departments.forEach(department => {
            const row = tableBody.insertRow();

            const values = [
                department.department || "Unassigned",
                department.totalEmployees,
                department.averagePerformance + "%",
                department.averageProductivity + "%",
                department.averageAttendance + "%"
            ];

            values.forEach(value => {
                const cell = row.insertCell();
                cell.textContent = value;
            });
        });

    } catch (error) {
        console.error("Department analytics error:", error);

        tableBody.replaceChildren();

        const row = tableBody.insertRow();
        const cell = row.insertCell();

        cell.colSpan = 5;
        cell.textContent = "Could not load department analytics.";
    }
}

loadDepartmentAnalytics();