# AUREL — marketplace de relógios

Frontend do marketplace AUREL em React, TypeScript, Vite e Motion. A vitrine de relógios e pulseiras consulta os anúncios ativos da API; `src/data.ts` continua apenas como arte demonstrativa nas cenas editoriais.

## Executar

```bash
pnpm install
pnpm dev
```

Suba também o backend em `C:\Users\vicel\marketplace-relogios-backend` na porta 3000. O Vite encaminha `/api` para essa porta. Para produção, configure `VITE_API_BASE_URL` com a URL pública do backend antes do build e inclua o domínio do frontend em `CORS_ORIGINS` no backend. Consulte `.env.example`; nenhuma chave do Supabase deve ficar neste frontend.

Para gerar a versão de produção: `pnpm build`. Para visualizá-la: `pnpm preview`.

## O que já funciona

- Vitrine responsiva com abertura cinematográfica: relógio dimensional girando, saída automática e opção de rever a cena na primeira tela.
- Cena com relógio e textos que mudam conforme a rolagem, movimento de profundidade no destaque, barra de progresso, revelação da coleção e reflexos discretos nos cartões. As animações respeitam `prefers-reduced-motion`.
- Galeria editorial "AUREL in Motion" com três ensaios visuais, troca automática com pausa, seleção manual e acesso à coleção. A composição usa a linguagem de destaque editorial e vitrines curtas observada no Motionographer como referência, sem reproduzir seu layout, marca ou conteúdo.
- Cada relógio agora abre uma página completa em `/relogios/<nome>`, com três ângulos visuais, história, especificações, seleção de quantidade, sacola e peças relacionadas. O link funciona mesmo após atualizar a página; os dados técnicos e os preços ainda são demonstrativos.
- A coleção consulta `/listings?kind=WATCH`, mostra preços, estoque e fotos públicas reais. As cenas animadas continuam usando modelos demonstrativos e não representam anúncios à venda.
- A aba `/pulseiras` consulta `/listings?kind=STRAP`, mostra fotos reais e filtra os anúncios por material e largura. Há página individual e guia básico de encaixe.
- A abertura da aba de pulseiras revela a peça em giro 3D. Uma cena fixa controlada pela rolagem muda a perspectiva da pulseira e alterna os textos antes do catálogo.
- A sacola reúne relógios e pulseiras e guarda a largura selecionada para cada pulseira. O estado da sacola é local à sessão da página.
- A primeira tela foi redesenhada como uma cena contínua com tipografia em escala grande, órbitas, destaque do produto e faixa inferior.
- Alternância de destaque, filtros, busca, favoritos, detalhes dos produtos e sacola local.
- As páginas de detalhe consultam `/listings/:slug`. A sacola ainda é local e a finalização da compra continua indisponível; nenhum pedido ou pagamento é enviado.

## Próxima etapa: microserviços

O plano de contas, lojas, permissões, serviços, compras com vários vendedores e etapas de implementação está em [docs/arquitetura-marketplace.md](docs/arquitetura-marketplace.md). É uma proposta de arquitetura; os serviços e o checkout real ainda não foram implementados.

Os ZIPs de Potala foram consultados apenas para entender a divisão de responsabilidades. Nenhum código ou interface do Potala foi copiado. A integração pública do catálogo já usa a API do backend AUREL. Identidade, sacola persistente, pedidos e pagamentos continuam para etapas futuras. Valores, estoque, frete e disponibilidade devem ser confirmados pelo backend antes de qualquer compra.

## Arte

`public/editorial-watch.png` foi gerada para esta vitrine como uma imagem editorial. O relógio interativo principal e os cartões são construídos com CSS e transformações 3D, sem depender de um arquivo de modelo pesado.
