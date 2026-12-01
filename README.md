# Bíblia Sagrada · Estudo bíblico interativo

Estudo bíblico navegável (Jesus no centro, trilhas de Gênesis em diante), com login por telefone e senha, progresso salvo na nuvem, anotações privadas, plano semanal e painel do administrador com mensagens de WhatsApp.

## Estrutura
| Caminho | O que é |
| --- | --- |
| `index.html` | Página do aluno (login, primeiro acesso, estudo, plano, explorar) |
| `admin.html` | Painel do administrador |
| `assets/config.js` | URL do Supabase e chave **publishable** (pública) |
| `assets/comum.js` · `app.js` · `admin.js` · `app.css` | Código do site |
| `assets/conteudo.json` | Conteúdo gerado a partir de `conteudo/*.md` |
| `conteudo/` | Textos dos estudos em Markdown (fonte) |
| `scripts/build_conteudo.py` | Gera o `conteudo.json` |
| `supabase/` | SQL do banco (já executado) |

## Adicionar ou corrigir conteúdo
1. Edite ou crie arquivos em `conteudo/` (páginas começam com `# 👤`, `# 🧵` ou `# 📍`).
2. Rode `python3 scripts/build_conteudo.py`.
3. Publique o `assets/conteudo.json` atualizado.

Links entre páginas: `[[Abraão]]` ou `[[Monte Ararate|Ararate]]`. Links para páginas que ainda não existem aparecem como "em breve".

## Segurança
- Só a chave **publishable** fica no site. A `service_role`/secret **nunca** vai para cá.
- Regras RLS: cada igreja vê só os seus dados; anotações são visíveis apenas para o próprio usuário.
- No Supabase, "Confirm email" deve ficar **desligado** (o login usa um e-mail interno `tel<telefone>@bibliasagrada.app`).

## Pendências conhecidas
- Troca de senha esquecida: hoje o admin não consegue redefinir a senha de quem já ativou. Próxima versão: função segura no servidor (Edge Function).
