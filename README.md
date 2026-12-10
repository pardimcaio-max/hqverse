# HQVERSE — site de quadrinhos

Projeto inicial do HQVERSE: site responsivo com estética de revista em quadrinhos, biblioteca pública, leitor de páginas e painel privado de publicação.

## O que já está preparado

- Página inicial e biblioteca pública.
- Leitor de capítulos com navegação página a página.
- Painel de criador com login por e-mail e senha.
- Cadastro de HQ, sinopse, capa e páginas.
- Armazenamento das imagens no Supabase Storage.
- Banco de dados para HQs, capítulos e páginas.
- Publicação ou rascunho de uma HQ.

## 1. Criar o projeto Supabase

1. Acesse https://supabase.com/ e crie uma conta/projeto.
2. No painel do projeto, abra **SQL Editor**.
3. Cole e execute o conteúdo de `supabase-schema.sql`.
4. Em **Project Settings → API**, copie a **Project URL** e a chave pública **anon** (ou publishable key compatível com o cliente).
5. Abra `app.js` e substitua:
   - `COLE_A_URL_DO_SEU_PROJETO` pela Project URL.
   - `COLE_A_CHAVE_PUBLICA_ANON` pela chave pública anon.
6. Salve o arquivo.

**Nunca coloque a `service_role` key no site.** O navegador deve usar somente a chave pública anon/publishable, protegida pelas políticas RLS.

## 2. Criar o acesso do criador

1. No Supabase, abra **Authentication → Users**.
2. Crie um usuário com seu e-mail e uma senha forte.
3. Desative o cadastro público de usuários em **Authentication → Providers / Sign up**, se estiver habilitado. O painel deve ser só seu.
4. O login desse usuário será usado na área **Criador** do HQVERSE.

As políticas deste projeto permitem que usuários autenticados alterem o conteúdo. Por isso, mantenha o cadastro público desativado e não compartilhe o acesso do criador.

## 3. Testar localmente

Como os arquivos usam JavaScript no navegador, rode um servidor local na pasta do projeto. Uma opção é:

```bash
python -m http.server 8000
```

Depois abra `http://localhost:8000`.

## 4. Publicar na internet com Vercel

1. Crie uma conta em https://vercel.com/.
2. Crie um repositório no GitHub e envie os arquivos desta pasta.
3. Na Vercel, escolha **Add New → Project** e importe o repositório.
4. Como é um site estático, não precisa de build command. Use `./` como diretório de saída, se solicitado.
5. Ao concluir, a Vercel fornecerá um endereço público `*.vercel.app`. Você poderá conectar um domínio próprio depois.

## Como publicar um quadrinho

1. Abra o site e entre em **Criador**.
2. Faça login com o usuário criado no Supabase.
3. Preencha título, sinopse, capa e título do capítulo.
4. Selecione as imagens das páginas na ordem correta.
5. Marque “Publicar imediatamente” e clique em **Publicar no HQVERSE**.

## Limitações desta primeira versão

- O formulário publica um HQ com seu primeiro capítulo. O gerenciamento de múltiplos capítulos, edição e exclusão será uma próxima melhoria.
- As páginas são exibidas na ordem em que forem selecionadas. Para garantir a ordem, nomeie os arquivos `001`, `002`, `003` etc.
- Não há comentários, perfis de leitores ou sistema de curtidas nesta versão.
- O bucket é público para que qualquer visitante consiga ler as imagens publicadas. Não envie imagens privadas.
- Antes de abrir ao público, teste com uma HQ pequena e confira se capa, capítulos e páginas aparecem corretamente.

## Estrutura

- `index.html` — estrutura das páginas.
- `styles.css` — visual comic e responsividade.
- `app.js` — navegação, leitor, autenticação e publicação.
- `supabase-schema.sql` — tabelas, políticas de acesso e bucket.
- Atualização de publicação do HQVERSE.
