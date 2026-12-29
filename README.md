# Caderneta Escolar Digital

Colégio e Curso Opção · Ano letivo 2027

Diários por disciplina, planejamento anual e bimestral, chamada, notas, recuperação, observações pedagógicas, boletins e histórico escolar. A gestão também prepara as fichas 18 e 19 para conferência e assinatura.

| Pasta | O que é | Onde roda |
| --- | --- | --- |
| [client](client/) | Interface em Next.js | Vercel |
| [server](server/) | API em Node.js (Hono), login e regras de acesso | Render |
| [shared](shared/) | Cálculo de notas e frequência usado pelos dois lados | Incluído nos dois |

O banco é Postgres, hospedado no Neon. O navegador só fala com o endereço do `client`, que repassa `/api/*` para o `server`. Assim o cookie de login fica no mesmo domínio e não é preciso configurar CORS.

## Rodar na sua máquina

Você precisa do Node.js 22.13 ou superior e de um Postgres.

```sh
npm install
createdb caderneta
cp server/.env.example server/.env
npm run db:migrate
npm run owner:invite -- "Nome de quem administra"
npm run dev
```

Antes de migrar, ajuste `DATABASE_URL` e `OWNER_EMAIL` em `server/.env`. O comando `owner:invite` mostra o link para criar a senha de administrador. Com o `npm run dev` ligado, abra esse link no navegador.

## Login e acessos

- Não existe cadastro aberto. O administrador é a conta do `OWNER_EMAIL`.
- As outras pessoas são cadastradas em **Acessos**. O botão **Gerar link** cria um link para a pessoa definir a própria senha. Ele vale por 7 dias e só funciona uma vez.
- Se alguém esquecer a senha, gere um novo link. Se for o administrador, rode `owner:invite` de novo.
- Trocar a senha encerra as sessões abertas dessa conta. Uma sessão dura 7 dias.
- Depois de 10 tentativas em 15 minutos, o login daquele e-mail fica bloqueado até o fim desse período.
- Inativar um perfil em **Acessos** corta o acesso na hora.

## Publicar

Siga esta ordem, porque cada etapa usa um endereço da anterior.

### 1. Neon

1. Crie um projeto na região **AWS US East (N. Virginia)**, a mesma do `render.yaml`.
2. Em **Connect**, desligue **Connection pooling** e copie a URL. O servidor usa a conexão direta porque também aplica as migrações.

### 2. Render

1. Em **New > Blueprint**, escolha este repositório. O Render lê o [render.yaml](render.yaml).
2. Preencha `DATABASE_URL` com a URL do Neon e `OWNER_EMAIL` com o e-mail do administrador.
3. Depois do deploy, confira se `https://<seu-servico>.onrender.com/healthz` responde `ok`.

As migrações rodam sempre que o servidor inicia. No plano gratuito, o serviço dorme após 15 minutos sem uso e leva cerca de um minuto para voltar. A tela de entrada avisa quando isso acontece.

### 3. Vercel

1. Importe o repositório e defina **Root Directory** como `client`.
2. Crie a variável `API_URL` com o endereço do Render, sem barra no final.
3. Faça o deploy. Se mudar `API_URL` depois, publique de novo, porque o valor é lido no build.

### 4. Primeiro acesso

Na sua máquina, gere o link do administrador apontando para o banco de produção:

```sh
DATABASE_URL="<url do Neon>" \
OWNER_EMAIL="<mesmo e-mail do Render>" \
APP_URL="https://<seu-projeto>.vercel.app" \
npm run owner:invite -- "Nome de quem administra"
```

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Sobe `server` e `client` |
| `npm run build` | Compila os dois |
| `npm run typecheck` | Confere os tipos |
| `npm run db:generate` | Gera uma migração após mudar `server/src/db/schema.ts` |
| `npm run db:migrate` | Aplica as migrações |
| `npm run owner:invite` | Gera o link de senha do administrador |

## Cuidados

- Não coloque no Git cadastros, históricos, relatórios de estudantes, backups nem chaves de acesso.
- Use bancos separados para teste e produção.
- O código inclui a identidade visual da escola. Prefira um repositório privado.
