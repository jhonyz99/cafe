const base = "http://localhost:5000/api";

async function req(path, { method = "GET", token, json, formData } = {}) {
  const headers = {};
  if (token) headers["x-auth-token"] = token;
  let body;

  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (formData) {
    body = formData;
  }

  const res = await fetch(base + path, { method, headers, body });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function main() {
  const adminLogin = await req("/auth/login", {
    method: "POST",
    json: { email: "admin@gmail.com", password: "admin@123" },
  });
  console.log("adminLogin", adminLogin.status, adminLogin.data);
  if (adminLogin.status !== 200) return;

  const adminToken = adminLogin.data.token;

  const email = `chef+${Date.now()}@example.com`;
  const password = "chefpass";

  const createStaff = await req("/auth/create-staff", {
    method: "POST",
    token: adminToken,
    json: { email, password, full_name: "Chef User", role: "chef" },
  });
  console.log("createStaff", createStaff.status, createStaff.data);

  const chefLogin = await req("/auth/login", {
    method: "POST",
    json: { email, password },
  });
  console.log("chefLogin", chefLogin.status, chefLogin.data);
  if (chefLogin.status !== 200) return;

  const chefToken = chefLogin.data.token;

  const addMenu = await req("/menu", {
    method: "POST",
    token: chefToken,
    json: {
      name: "Test Dish",
      description: "Yum",
      price: 12.5,
      category: "Mains",
      image_url: "",
      is_available: true,
      ingredients: ["A", "B"],
    },
  });
  console.log("addMenu", addMenu.status, addMenu.data);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
