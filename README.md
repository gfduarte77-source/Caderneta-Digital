# Caderneta Escolar Digital

Colégio e Curso Opção · Ano letivo 2027

O projeto reúne diários por disciplina, planejamento anual e bimestral, chamada, notas, recuperação, observações pedagógicas, boletins e histórico escolar. A gestão também pode preparar as fichas 18 e 19 para conferência e assinatura.

| Pasta | Para que serve | Armazenamento |
| --- | --- | --- |
| [oficial](oficial/) | Aplicação institucional com controle de acesso por perfil | Cloudflare D1 |

Use um repositório privado. O código inclui a identidade visual da escola. Não inclua nessa pasta cadastros, históricos, relatórios de estudantes, backups nem chaves de acesso.

## Preparar a aplicação institucional para desenvolvimento

Use Node.js 22.13 ou superior e npm. Em uma instalação nova, crie o esquema do banco local com as duas migrações, uma única vez e na ordem indicada.

```sh
cd oficial
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_abnormal_randall_flagg.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_open_galactus.sql
```

Para o perfil de teste local do ambiente portátil, crie `oficial/.dev.vars` com a linha `OWNER_EMAIL=seedy@sites.test` e execute `npm run dev` em `oficial`. A simulação de login só deve ser usada em desenvolvimento na máquina local. Consulte as [notas técnicas](oficial/README.md) para detalhes sobre o ambiente.

## Segurança e publicação

Esta cópia contém o código e as migrações SQL. As informações salvas no banco da escola ficam separadas do repositório. Não há sincronização automática com os sites publicados.

- Na cópia exportada, o acesso administrativo depende de `OWNER_EMAIL` configurado no servidor, e o endereço de convite usa a origem da aplicação. Os identificadores do projeto hospedado foram retirados de `.openai/hosting.json`.
- A aplicação institucional depende de um Worker, do vínculo `DB` e da autenticação confiável do ChatGPT Sites. Em outra hospedagem, adapte a autenticação antes de disponibilizar o serviço. Nunca aceite cabeçalhos de identidade enviados diretamente pelo visitante.
- Mantenha o banco de produção separado do ambiente de testes e restrinja os acessos. Confirme as permissões com perfis de teste antes de inserir dados reais. Preserve e teste os backups fora do Git.
- O GitHub armazena e versiona o código. O GitHub Pages, isoladamente, não executa a API institucional.

## Verificar o código

Em `oficial`, após instalar as dependências, rode `npx tsc --noEmit` e `npm run build`.
