const API_URL = "https://digital-workforce-performance-analytics.onrender.com/api/employees";
const token = sessionStorage.getItem("adminToken");

if (!token) {
    window.location.href = "admin-login.html";
}

const pageType = document.body.dataset.page;

const pageConfig = {
    attendance: {
        title: "Employee Attendance",
        subtitle: "Monitor employee attendance rates",
        heading: "Attendance Overview",
        field: "attendanceRate",
        label: "Attendance Rate",
        suffix: "%",
        getStatus: value =>
            value >= 90 ? "Excellent" :
            value >= 75 ? "Good" : "Needs Improvement"
    },

    performance: {
        title: "Employee Performance",
        subtitle: "Monitor employee performance scores",
        heading: "Performance Overview",
        field: "performanceScore",
        label: "Performance Score",
        suffix: "%",
        getStatus: value =>
            value >= 90 ? "Excellent" :
            value >= 75 ? "Good" : "Needs Improvement"
    },

    productivity: {
        title: "Employee Productivity",
        subtitle: "Monitor employee productivity scores",
        heading: "Productivity Overview",
        field: "productivity",
        label: "Productivity Score",
        suffix: "%",
        getStatus: value =>
            value >= 90 ? "Excellent" :
            value >= 75 ? "Good" : "Needs Improvement"
    }
};

async function loadRecords() {
    const config = pageConfig[pageType];
    const tbody = document.getElementById("recordsBody");
    const status = document.getElementById("pageStatus");

    if (!config || !tbody || !status) return;

    try {
        const response = await fetch(API_URL, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        if (response.status === 401 || response.status === 403) {
            sessionStorage.removeItem("adminToken");
            window.location.href = "admin-login.html";
            return;
        }

        if (!response.ok) {
            throw new Error("Unable to fetch employee records.");
        }

        const employees = await response.json();

        document.getElementById("pageTitle").textContent =
            config.title;

        document.getElementById("pageSubtitle").textContent =
            config.subtitle;

        document.getElementById("totalCount").textContent =
            employees.length;

        if (employees.length === 0) {
            tbody.innerHTML =
                `<tr><td colspan="5">No employee records found. Add employees first.</td></tr>`;
            status.textContent = "Connected to backend successfully.";
            return;
        }

        tbody.replaceChildren();

        employees.forEach(employee => {
            const value = Number(employee[config.field]) || 0;
            const row = document.createElement("tr");

            const values = [
                employee.name || "N/A",
                employee.email || "N/A",
                employee.department || "Unassigned",
                value + config.suffix,
                config.getStatus(value)
            ];

            values.forEach(item => {
                const cell = document.createElement("td");
                cell.textContent = item;
                row.appendChild(cell);
            });

            tbody.appendChild(row);
        });

        status.textContent = "Connected successfully to MongoDB through the API.";

    } catch (error) {
        console.error(error);
        status.textContent =
            "Could not load records. Check that the backend server is running.";
        tbody.innerHTML =
            `<tr><td colspan="5">Failed to load employee records.</td></tr>`;
    }
}

loadRecords();