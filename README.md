# Locadora RN • Instalação

O site usa HTML, CSS e JavaScript. A Vercel executa build.mjs para criar public/config.js. Só a pasta public é publicada. Não precisa de PHP nem de computador ligado.

## 1. Preparar o Supabase

1. Em https://supabase.com/dashboard crie um projeto novo. Abra SQL Editor → New query. Cole o arquivo 01_banco.sql inteiro e clique em Run uma única vez. O script usa o esquema public, a extensão btree_gist e tabelas com prefixo rn_. Mantenha a Data API habilitada.
2. Em Authentication → Users → Add user, crie um usuário com e-mail e senha e confirme o e-mail. Copie o UUID do usuário.
3. No SQL Editor, em outra consulta, substitua o texto entre aspas pelo UUID e execute o comando abaixo.

~~~sql
insert into public.rn_acesso(usuario) values ('COLE-O-UUID-AQUI');
~~~

Cada usuário autorizado pode ler, editar e apagar os dados da mesma locadora. Repita a autorização apenas para funcionários de confiança. Para remover acesso use DELETE FROM public.rn_acesso WHERE usuario = 'UUID'; com o UUID correto. Não há cadastro aberto na interface.

4. Opcionalmente, no banco ainda vazio, execute uma única vez o conteúdo de 02_dados_privados.sql, entregue à parte. Ele importa o backup SQL do ZIP original, inclusive nomes e placas. Não envie esse arquivo ao GitHub. Para começar do zero, pule esta etapa.
5. Copie a Project URL em Connect e a chave Publishable em Settings → API Keys. Nunca informe senha do banco, chave secret ou service_role no site.

## 2. Publicar

1. Extraia o ZIP do site. No GitHub crie um repositório e use Add file → Upload files. Arraste a pasta public inteira e os arquivos da raiz. Confirme com Commit changes. Confira que vercel.json e build.mjs aparecem na raiz junto à pasta public.
2. Em https://vercel.com/new importe o repositório. Use o preset Other e a raiz padrão. O vercel.json já indica o comando e a saída.
3. Em Environment Variables crie SUPABASE_URL com a URL https://SEU-PROJETO.supabase.co e SUPABASE_PUBLISHABLE_KEY com a chave sb_publishable_... . Os dois valores são enviados ao navegador. As permissões são aplicadas pelo banco.
4. Clique em Deploy. Se alterar as variáveis depois, faça Redeploy. Abra o domínio gerado e entre com o usuário criado no passo 1. Recarregar a página exige novo login.

## 3. Conferir

Sem importação, cadastre um veículo e um cliente antes da primeira locação. Registre os pagamentos em Receitas, pois o valor mensal do contrato não gera recebimento automático. Em Despesas informe a quilometragem na troca de óleo. O histórico aumenta o odômetro e a exclusão de um lançamento não reverte essa leitura. Confira a edição do veículo se precisar corrigir. Ao encerrar uma locação, informe a data final. O veículo fica disponível nessa data. Períodos de mesmo início e fim duram zero dias.

Com a importação, selecione 2026 e Ano inteiro. Confira 5 veículos, 7 clientes, 7 locações, 12 receitas e 22 despesas. Clique em Atualizar para ver alterações da equipe. Teste também uma conta sem autorização, que deve ficar sem acesso.

CSV exporta as linhas visíveis para planilhas. A impressão permite salvar em PDF. Esta versão não inclui importação e exportação nativas de XLSX, restauração pelo painel ou personalização de marca do PHP. Use os recursos de backup do banco antes de alterações importantes.
