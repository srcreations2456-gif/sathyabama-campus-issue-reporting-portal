
let selectedRole = "student";
let issueChart = null;

function setRole(el, role){
  selectedRole = role;
  document.querySelectorAll(".role-btn").forEach(btn => btn.classList.remove("active"));
  el.classList.add("active");
}

function login(){
  fetch("/api/login", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({
      username:document.getElementById("username").value,
      password:document.getElementById("password").value,
      role:selectedRole
    })
  })
  .then(r=>r.json())
  .then(d=>{
    if(d.success){
      localStorage.setItem("user", JSON.stringify(d.user));
      if(d.user.role === "admin"){
        location.href = "pages/admin.html";
      }else{
        location.href = "pages/student.html";
      }
    }else{
      document.getElementById("msg").innerHTML = d.message || "Login failed";
    }
  })
  .catch(()=>{
    document.getElementById("msg").innerHTML = "Server error";
  });
}

function logout(){
  localStorage.removeItem("user");
  if(location.pathname.includes("/pages/")){
    location.href = "../index.html";
  }else{
    location.href = "index.html";
  }
}

function showStudent(id){
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

function showAdmin(id){
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

function submitIssue(){
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const form = new FormData();
  form.append("regno", user.regno || "");
  form.append("name", user.name || "");
  form.append("department", user.department || "");
  form.append("title", document.getElementById("title").value);
  form.append("place", document.getElementById("place").value);
  form.append("category", document.getElementById("category").value);
  form.append("priority", document.getElementById("priority").value);
  form.append("description", document.getElementById("description").value);

  const fileInput = document.getElementById("image");
  if(fileInput.files[0]){
    form.append("image", fileInput.files[0]);
  }

  fetch("/api/report", { method:"POST", body:form })
  .then(r=>r.json())
  .then(d=>{
    document.getElementById("issueMsg").innerHTML = d.message || "Issue submitted";
  })
  .catch(()=>{
    document.getElementById("issueMsg").innerHTML = "Submission failed";
  });
}

function loadStudentIssues(){
  showStudent("studentIssuesPage");
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  fetch(`/api/issues/student/${user.regno}`)
  .then(r=>r.json())
  .then(data=>{
    const box = document.getElementById("studentIssues");
    box.innerHTML = data.length ? data.map(i => `
      <div class="issue-card">
        <h3>${i.title}</h3>
        <p><b>Place:</b> ${i.place_name}</p>
        <p><b>Category:</b> ${i.category}</p>
        <p><b>Description:</b> ${i.description}</p>
        <span class="badge-pill ${statusClass(i.status)}">${i.status}</span>
        <span class="badge-pill ${String(i.priority).toLowerCase()}">${i.priority}</span>
        ${i.image ? `<img src="/uploads/${i.image}" alt="issue image">` : ""}
      </div>
    `).join("") : "<p>No issues reported yet.</p>";
  });
}

function loadAllIssues(){
  showAdmin("adminIssuesPage");
  fetch("/api/issues")
  .then(r=>r.json())
  .then(data=>{
    const box = document.getElementById("adminIssues");
    box.innerHTML = data.length ? data.map(i => `
      <div class="issue-card">
        <h3>${i.title}</h3>
        <p><b>Student:</b> ${i.name} (${i.regno})</p>
        <p><b>Department:</b> ${i.department}</p>
        <p><b>Place:</b> ${i.place_name}</p>
        <p><b>Category:</b> ${i.category}</p>
        <p><b>Description:</b> ${i.description}</p>
        <span class="badge-pill ${statusClass(i.status)}">${i.status}</span>
        <span class="badge-pill ${String(i.priority).toLowerCase()}">${i.priority}</span>
        ${i.image ? `<img src="/uploads/${i.image}" alt="issue image">` : ""}
        <div class="status-row">
          <button class="status-btn btn-open" onclick="updateStatus(${i.id}, 'Open')">Open</button>
          <button class="status-btn btn-progress" onclick="updateStatus(${i.id}, 'In Progress')">In Progress</button>
          <button class="status-btn btn-resolved" onclick="updateStatus(${i.id}, 'Resolved')">Resolved</button>
        </div>
      </div>
    `).join("") : "<p>No issues found.</p>";
  });
}

function updateStatus(id, status){
  fetch("/api/status", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({ id, status })
  }).then(()=>loadAllIssues());
}

function loadAnalytics(){
  showAdmin("analyticsPage");
  fetch("/api/analytics")
  .then(r=>r.json())
  .then(data=>{
    const stats = document.getElementById("adminStats");
    if(stats){
      stats.innerHTML = `
        <div class="card"><h3>${data.total || 0}</h3><p>Total Issues</p></div>
        <div class="card"><h3>${data.open || 0}</h3><p>Open Issues</p></div>
        <div class="card"><h3>${data.resolved || 0}</h3><p>Resolved Issues</p></div>
      `;
    }

    const chartEl = document.getElementById("issueChart");
    if(chartEl && window.Chart){
      const labels = (data.categories || []).map(x=>x.category);
      const values = (data.categories || []).map(x=>x.total);
      if(issueChart) issueChart.destroy();
      issueChart = new Chart(chartEl, {
        type:"bar",
        data:{
          labels,
          datasets:[{ label:"Issues by Category", data:values }]
        },
        options:{ responsive:true, maintainAspectRatio:true }
      });
    }
  });
}

function statusClass(status){
  const s = String(status).toLowerCase();
  if(s === "open") return "open";
  if(s === "in progress") return "progress";
  if(s === "resolved") return "resolved";
  return "open";
}

window.addEventListener("DOMContentLoaded", ()=>{
  if(location.pathname.includes("admin.html")){
    loadAnalytics();
  }
});
