// Configuração pública. A chave "publishable" pode ficar no navegador:
// a segurança dos dados é garantida pelas regras RLS do banco.
// NUNCA coloque aqui a service_role / secret key.
window.BS_CONFIG = {
  SUPABASE_URL: 'https://rtbbfbztacpjbwpjuifo.supabase.co',
  SUPABASE_KEY: 'sb_publishable_ZuYF8wNTsHM2-MgWpzcTGA_GADq4Yz4',
  EMAIL_DOMINIO: 'bibliasagrada.app', // e-mail interno: tel<telefone>@bibliasagrada.app
  NOME_SITE: 'Bíblia Sagrada',
  // Chave PÚBLICA das notificações (gerada em ferramentas/gerar_chaves_notificacao.html). A privada fica só no Supabase.
  VAPID_PUBLIC: 'BJnLYGgMUyOtn3w49X6Ij9JoRJsvb2P_oVf_s5oIHEXmr0qB86W4iAdt687vhWT4FhragLodK0yTGa0-X171sH4'
};
