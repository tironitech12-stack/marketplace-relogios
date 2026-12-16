# DialHarbor: proposta de arquitetura do marketplace

Estado: proposta para a próxima etapa. Os serviços, cadastros, pagamentos e painéis descritos aqui ainda não estão implementados no frontend.

## Decisão principal: uma pessoa, uma conta

Toda conta autenticada pode comprar. A opção **Quero vender** inicia a abertura de uma loja vinculada ao mesmo usuário. Quem escolhe essa opção no cadastro cria primeiro a conta de comprador e segue diretamente para o formulário da loja. Quem já comprava usa **Abrir minha loja** sem criar outra conta. Depois da aprovação, a interface apresenta **Minhas compras** e **Painel da loja**; a pessoa pode alternar entre elas.

`CUSTOMER`, `SELLER` e `ADMIN` são permissões acumuláveis, não tipos mutuamente exclusivos de conta. A permissão de vender depende também de uma loja ativa e da associação do usuário àquela loja. `ADMIN` só pode ser concedida por operação interna auditada. Comprar os próprios anúncios deve ser bloqueado como regra do marketplace.

## Jornadas

| Ator | Entrada | Recursos principais |
| --- | --- | --- |
| Cliente | Cadastro comum | Perfil, endereços, favoritos, sacola, compras, avaliações e solicitação para abrir loja. |
| Futuro vendedor | Cadastro com **Quero vender** ou **Abrir minha loja** no perfil | Formulário da loja, dados da pessoa física ou jurídica, documentos, aceite dos termos e acompanhamento da análise. Continua podendo comprar. |
| Vendedor aprovado | Loja ativa | Identidade visual da loja, relógios e pulseiras, variantes, estoque, preços, pedidos recebidos, expedição, devoluções e indicadores. Continua podendo comprar. |
| Admin | Convite interno com autenticação reforçada | Análise de lojas e produtos, moderação, usuários, pedidos, disputas, taxas, relatórios e trilha de auditoria. |

O cadastro da loja terá estados `DRAFT → SUBMITTED → UNDER_REVIEW → ACTIVE`. A análise pode resultar em `REJECTED`, com motivo e possibilidade de reenvio, ou em `SUSPENDED` após a ativação. O vendedor não publica anúncios antes de `ACTIVE`. O admin não edita valores financeiros sem registrar autoria e justificativa.

O Mercado Livre permite começar com uma conta e validar a identidade para vender; também oferece uma página de marca para vendedores. Para a DialHarbor, a **loja será parte obrigatória do cadastro de vendedor**, uma decisão de produto nossa, não uma cópia do fluxo do Mercado Livre. A Amazon Brasil também usa verificação de documentação no cadastro de vendedores.

## Repositórios e responsabilidades

Cada serviço terá pasta, repositório, pipeline e propriedade de dados próprios. O gateway é a única entrada pública para as APIs. As interfaces podem começar no frontend atual, em rotas distintas, e ser separadas em novos repositórios quando houver necessidade operacional.

| Repositório proposto | Responsabilidade e dados que possui |
| --- | --- |
| `marketplace-relogios` | Vitrine React atual; depois, `/conta`, `/vender` e `/admin` com interfaces específicas e autorização na API. |
| `dialharbor-api-gateway` | Roteamento, limites de requisição, autenticação de borda e composição pontual de respostas. Sem regras financeiras ou tabelas de outros domínios. |
| `dialharbor-identity-service` | Usuário único, credenciais, verificação de email, sessões, recuperação de senha, permissões globais e endereços do comprador. |
| `dialharbor-sellers-service` | Loja, responsáveis e colaboradores, dados/documentos do cadastro, aprovação, suspensão, perfil público e vínculos de usuário com loja. |
| `dialharbor-catalog-service` | Categorias, anúncios, imagens, relógios, pulseiras, atributos, variantes/SKUs, preços publicados e estoque. Só loja ativa publica. |
| `dialharbor-orders-service` | Sacola persistente, pedido do comprador, subpedidos por loja, itens com preço congelado, estados, devoluções e avaliações. |
| `dialharbor-payments-service` | Integração com provedor, autorização/captura, webhooks, repasses/comissões, reembolsos e conciliação. Nenhuma credencial ou token de pagamento no frontend. |
| `dialharbor-notifications-service` | Email e notificações de cadastro, aprovação, pagamento, pedido e entrega, com retentativas. |

Envios e frete podem começar como módulo com contrato bem definido em pedidos. Um `dialharbor-shipping-service` separado só se justifica quando houver integração e operação de logística suficientes para ter ciclo de vida próprio. O painel de admin pode ser separado em `dialharbor-admin-frontend` antes de produção se a equipe ou a política de acesso exigir implantação isolada.

Os serviços não devem consultar ou alterar tabelas uns dos outros. Para o início, bancos lógicos ou schemas separados numa instância PostgreSQL reduzem custo; a separação de dados e permissões já deve permitir migrar para instâncias próprias. APIs versionadas atendem consultas síncronas; eventos como `StoreApproved`, `ProductPublished`, `OrderPlaced`, `PaymentConfirmed` e `InventoryReleased` alimentam trabalhos assíncronos. Outbox, consumidores idempotentes, retentativas e reconciliação evitam perda ou duplicação de mudanças.

## Compra com vários vendedores

Uma sacola pode exibir produtos de lojas diferentes. No servidor, a compra gera um pedido do comprador e um subpedido por vendedor, com preços e dados dos itens registrados naquele momento. O backend confere novamente preço, status da loja e estoque e reserva as unidades antes de iniciar o pagamento. Confirmação, cancelamento ou expiração atualizam pedidos e reservas por eventos idempotentes. Cada loja vê apenas seu subpedido; o comprador vê a compra agrupada.

**Decisão pendente para o checkout:** o Split 1:1 documentado pelo Mercado Pago divide um pagamento entre marketplace e um vendedor; para dividir uma cobrança entre vários vendedores, o produto 1:N exige habilitação comercial específica. No MVP, se usarmos o Split 1:1, a sacola pode continuar unificada, mas a finalização separará cobranças por vendedor e explicará isso antes da confirmação. Uma única cobrança para vendedores diferentes dependerá de um contrato 1:N ou de outro provedor que suporte esse fluxo. Frete, comissão, prazo de repasse, reembolso parcial e responsabilidade por devoluções precisam ser definidos antes da integração financeira.

## O que aproveitar dos ZIPs Potala

Os ZIPs mostram uma divisão inicial útil: gateway, identidade, vendedores, catálogo e pedidos com NestJS, Prisma e PostgreSQL. A DialHarbor pode usar essa **organização como referência**, sem copiar regras de negócio ou interface. Adaptações necessárias:

1. O cadastro `/auth/seller/register` do Potala cria usuário vendedor e loja em uma operação acoplada. Na DialHarbor, criar conta e solicitar loja são passos separados; o mesmo usuário pode virar vendedor depois, sem outra conta.
2. O modelo de `UserRole` do Potala permite papéis acumuláveis; manter a capacidade de comprador ao ativar `SELLER`. As rotas de compra não devem exigir exclusivamente `CUSTOMER` se isso impedir um vendedor de comprar.
3. O serviço de vendedores já tem estados de aprovação, rejeição e suspensão. Acrescentar formulário completo, documentos privados, reenvio e auditoria para a jornada da DialHarbor.
4. O catálogo precisa de consulta pública, filtros, imagens e gestão completa de anúncios, além de variantes adequadas a relógios e pulseiras (por exemplo, pulseiras de 18, 20 e 22 mm como SKUs separados).
5. O serviço de pedidos do Potala usa pagamento mock e deixa frete, comissão, idempotência, webhooks e conciliação pendentes. Não habilitar checkout real até que esses fluxos existam e sejam testados.

## Sequência recomendada

1. Definir contratos de conta, loja, produto e permissões; implementar identidade e abertura/aprovação da loja. Criar telas de cadastro, **Abrir minha loja**, status da análise e painel admin de aprovação.
2. Ligar a vitrine atual a catálogo real, com loja pública, relógios, pulseiras, variantes, imagens e estoque. Produtos de demonstração permanecem identificados como tal até a migração.
3. Implementar painel do vendedor para anúncios, estoque e pedidos; criar as regras de visibilidade e moderação do admin.
4. Escolher o arranjo de pagamentos para vários vendedores e as regras comerciais. Implementar pedidos, pagamentos, frete, notificações, devoluções e conciliação antes de liberar compras reais.

## Referências oficiais consultadas

- [Mercado Livre: criar conta e validar identidade](https://vendedores.mercadolivre.com.br/nota/como-criar-uma-conta-no-mercado-livre)
- [Mercado Livre: dados de pessoa física ou jurídica para vender](https://vendedores.mercadolivre.com.br/nota/como-validar-passo-a-passo-a-identidade-da-sua-empresa)
- [Mercado Livre: Minha Página para vendedores](https://www.mercadolivre.com.br/landing/Minha-pagina)
- [Amazon Brasil: cadastro e verificação do vendedor](https://venda.amazon.com.br/guia-cadastro-vendedor-amazon)
- [Mercado Pago: requisitos do Split 1:1 e disponibilidade do 1:N](https://www.mercadopago.com.br/developers/pt/docs/split-payments/split-1-1/prerequisites)
- [Mercado Pago: integração do Split 1:1](https://www.mercadopago.com.br/developers/pt/docs/split-payments/split-1-1/integration-configuration/integrate-marketplace)
- [Mercado Pago: Split 1:N](https://www.mercadopago.com.br/developers/en/docs/checkout-api-orders/resources/split-payments-1-n)
