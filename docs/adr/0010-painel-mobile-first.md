# Painel mobile-first

O usuário definiu mobile-first como princípio do painel, pois a maioria dos
acessos ocorrerá por celular. Essa decisão orienta telas novas e alterações nos
fluxos existentes, mantendo acesso pelo computador.

Projetar primeiro conteúdo, navegação, formulários e ações para telas pequenas e
uso por toque. O CSS base atende esse cenário; acrescentar adaptações para telas
maiores quando necessárias, preferindo media queries com `min-width`. Ações
essenciais devem funcionar sem depender de hover, com controles legíveis e
espaçamento adequado ao toque. Listagens e tabelas devem preservar leitura e
acesso às ações no celular.

Validar primeiro os fluxos em viewport de celular, incluindo estados de erro,
conteúdo longo e uso dos controles. Depois conferir a adaptação em telas maiores.
Preservar operação por teclado, foco visível e rótulos acessíveis conforme o guia
de frontend. Testes em viewport não substituem conferência em aparelho real quando
o comportamento depender do dispositivo.

Consideramos projetar primeiro para desktop e adaptar depois. Priorizamos o
celular para que as decisões de hierarquia e interação atendam ao principal meio
de acesso desde o início. Isso não exige trocar Fastify/EJS, criar aplicativo
nativo ou acrescentar framework de interface.
