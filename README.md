# Song Transportes — React + Vite

Site institucional responsivo da Song Transportes, com identidade visual preta e verde, serviços, contato por WhatsApp e sistema de avaliações com estrelas amarelas.

## Tecnologias
- React 18
- Vite
- CSS
- localStorage do navegador para salvar avaliações neste dispositivo

## Como executar
1. Instale o Node.js (versão LTS).
2. Abra esta pasta no terminal.
3. Execute `npm install`.
4. Execute `npm run dev`.
5. Abra o endereço local informado pelo Vite.

Para gerar a versão de publicação: `npm run build`. Os arquivos serão gerados na pasta `dist`.

## Importante sobre as avaliações
Sem banco de dados, os comentários e notas são armazenados no localStorage do navegador. Isso significa que permanecem disponíveis apenas no mesmo navegador e dispositivo. Outros visitantes não verão avaliações enviadas por outra pessoa, e limpar os dados do navegador pode apagá-las. Para avaliações compartilhadas entre todos os visitantes, será necessário futuramente conectar um banco de dados ou serviço equivalente.
