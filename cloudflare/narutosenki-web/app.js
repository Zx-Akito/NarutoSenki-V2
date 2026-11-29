const API="https://narutosenki-v2-fix.mlbbat.workers.dev";
let mode="register";
const form=document.getElementById("accountForm");
const statusEl=document.getElementById("status");
const submit=document.getElementById("submit");

document.querySelectorAll(".tab").forEach((button)=>{
  button.addEventListener("click",()=>{
    mode=button.dataset.mode;
    document.querySelectorAll(".tab").forEach((tab)=>tab.classList.toggle("active",tab===button));
    submit.textContent=mode==="register"?"Create account":"Log in";
    document.getElementById("password").autocomplete=mode==="register"?"new-password":"current-password";
    setStatus("");
  });
});

function setStatus(message,ok=false){
  statusEl.textContent=message;
  statusEl.className="status"+(ok?" ok":" err");
}

form.addEventListener("submit",async(event)=>{
  event.preventDefault();
  setStatus("Please wait…");
  submit.disabled=true;

  const body={
    username:document.getElementById("username").value.trim(),
    password:document.getElementById("password").value
  };

  try{
    const response=await fetch(API+"/api/"+mode,{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify(body)
    });
    const data=await response.json();

    if(!response.ok||!data.ok) throw new Error(data.error||"Request failed");

    if(mode==="login"){
      localStorage.setItem("narutosenki_token",data.token);
      showAccount(data.account);
      setStatus("Login successful.",true);
    }else{
      setStatus("Account created. You can now log in from the game.",true);
      document.querySelector('[data-mode="login"]').click();
    }
  }catch(error){
    setStatus(error.message||"Could not connect to server.");
  }finally{
    submit.disabled=false;
  }
});

async function checkSession(){
  const token=localStorage.getItem("narutosenki_token");
  if(!token)return;

  try{
    const response=await fetch(API+"/api/me",{
      headers:{authorization:"Bearer "+token}
    });
    const data=await response.json();

    if(response.ok&&data.ok){
      showAccount(data.account.username);
    }else{
      localStorage.removeItem("narutosenki_token");
    }
  }catch{}
}

function showAccount(account){
  const value=(key,fallback="0")=>account?.[key]===undefined||account?.[key]===null||account?.[key]===""?fallback:String(account[key]);
  document.getElementById("welcome").textContent="Welcome, "+value("username","");
  document.getElementById("profileName").textContent=value("username","—");
  document.getElementById("profileGroup").textContent=value("group_id");
  document.getElementById("profileId").textContent=value("id","—");
  document.getElementById("profilePwr").textContent=value("pwr");
  document.getElementById("profilePts").textContent=value("pts");
  document.getElementById("profileCoins").textContent=value("coins");
  document.getElementById("accountBox").hidden=false;
}

document.getElementById("logout").addEventListener("click",()=>{
  localStorage.removeItem("narutosenki_token");
  location.reload();
});

checkSession();