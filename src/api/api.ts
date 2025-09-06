import {DOMAIN , USERNAME , GAME_ID , PASSWORD} from './../consts/Presets.js'

const API = {
  login:  (domain: string) => `${domain}/api/v1/Login`,
  board:  (domain: string) => `${domain}/api/v1/board`,
  move:   (domain: string) => `${domain}/api/v1/Move`,
};

export async function apiLogin(): Promise<string> {
  const res = await fetch(API.login(DOMAIN), {
    method: 'POST',
    headers: {'Content-Type':'application/json','Accept':'application/json'},
    body: JSON.stringify({ GameID: GAME_ID, UserName: USERNAME, Password: PASSWORD })
  });
  if (!res.ok) throw new Error(`Login failed: HTTP ${res.status}`);
  const data = await res.json() as { token?: string };
  if (!data.token) throw new Error('No token returned from login');
  return data.token;
}

export async function apiBoard(token: string): Promise<Record<string, unknown> | null> {
  console.log("keep calling")
  const res = await fetch(API.board(DOMAIN), {
    method: 'POST',
    headers: {'Content-Type':'application/json','Accept':'application/json'},
    body: JSON.stringify({ token })
  });

  if (res.status === 204) return null;
  if (!res.ok) throw new Error(`Board failed: HTTP ${res.status}`);
  return res.json();
}

export async function apiMove(token: string, address: string): Promise<void> {

  const res = await fetch(API.move(DOMAIN), {
    method: 'POST',
    headers: {'Content-Type':'application/json','Accept':'application/json'},
    body: JSON.stringify({ token, Address: address })
  });
  if (!res.ok && res.status !== 204) throw new Error(`Move failed: HTTP ${res.status}`);
}