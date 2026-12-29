import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const chavePublicavel = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const authConfigurado = Boolean(url && chavePublicavel);
let cliente;

export function obterCliente() {
  if (!authConfigurado) {
    throw new Error("Configure o endereço e a chave publicável do Supabase no .env.local.");
  }

  cliente ??= createClient(url, chavePublicavel);
  return cliente;
}

function obterAuth() {
  return obterCliente().auth;
}

export async function cadastrar(email, senha) {
  const { data, error } = await obterAuth().signUp({
    email: email.trim(),
    password: senha,
    options: { emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).href },
  });

  if (error) throw error;
  return data;
}

export async function entrar(email, senha) {
  const { data, error } = await obterAuth().signInWithPassword({
    email: email.trim(),
    password: senha,
  });

  if (error) throw error;
  return data.session;
}

export async function sair() {
  const { error } = await obterAuth().signOut();
  if (error) throw error;
}

export async function carregarSessao() {
  const { data, error } = await obterAuth().getSession();
  if (error) throw error;
  return data.session;
}

export function acompanharSessao(aoMudarSessao) {
  const { data: { subscription } } = obterAuth().onAuthStateChange(
    (_evento, sessao) => aoMudarSessao(sessao)
  );

  return () => subscription.unsubscribe();
}
