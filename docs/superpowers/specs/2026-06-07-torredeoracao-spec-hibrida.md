# Torre de Oracao — SPEC Hibrida (Produto + Tecnica)

Data: 2026-06-07  
Projeto: `torredeoracao`  
Versao de referencia: linha `1.4.x`

---

## 1) Resumo Executivo

`Torre de Oracao` e um aplicativo web/PWA para coordenar uma vigilia de oracao 24h, com foco em:

- cobertura continua de turnos ao longo do dia;
- engajamento comunitario (pedidos, parcerias, mural, avisos);
- suporte devocional (Biblia, versiculos, devocionais);
- operacao multi-igreja com administracao por papeis;
- operacao em tempo real com deploy continuo.

Este documento une:

- **SPEC de produto** (o que o sistema deve fazer e para quem);
- **SPEC tecnica** (como o sistema e construído, operado e evoluido).

---

## 2) Visao de Produto

### 2.1 Problema

Comunidades de fe tem dificuldade em manter uma escala de intercessao constante, com visibilidade de cobertura, acompanhamento em tempo real e incentivo de constancia individual/coletiva.

### 2.2 Solucao

Uma plataforma unica para:

- reservar e acompanhar turnos de oracao 24h;
- registrar check-in no momento da oracao;
- promover pedidos e apoio comunitario;
- entregar recursos biblicos e devocionais;
- apoiar liderancas com ferramentas administrativas.

### 2.3 Objetivos

1. Aumentar cobertura de turnos vagos.
2. Aumentar frequencia de check-ins de oracao.
3. Melhorar engajamento comunitario (apoios, comentarios, parcerias).
4. Reduzir carga operacional manual dos administradores.

### 2.4 Nao objetivos (curto prazo)

- monetizacao/plano pago;
- marketplace externo de comunidades;
- analytics avancado com BI dedicado.

---

## 3) Perfis e Permissoes

### 3.1 Perfis de usuario

- **Publico/Visitante**: navega conteudos abertos e visualiza torre.
- **Intercessor autenticado**: reserva, check-in, pedidos, comunidade, perfil.
- **Leader**: administracao parcial (ex.: documentos da propria igreja).
- **Admin**: gestao geral da torre e membros.
- **AdminGeral**: painel global com webhooks, igrejas, pastores e configuracoes sensiveis.

### 3.2 Modelo de autorizacao

- Baseado em `Supabase Auth` + tabela `user_roles`.
- Guardas no frontend: `ProtectedRoute` e `AdminRoute`.
- Regras no backend via RLS e funcao `has_role`.

---

## 4) Escopo Funcional

### 4.1 Torre 24h e mobilizacao

O sistema deve:

- gerar/exibir grade de turnos cobrindo 24h;
- permitir reserva individual e conjunta;
- destacar status visual de cada slot (agora, coberto, vago, meu turno, etc.);
- identificar e evidenciar turnos orfaos/proximos;
- aplicar regras especiais de reset diario de estado.

### 4.2 Check-in de oracao

O usuario autenticado deve:

- registrar check-in no horario do turno;
- alimentar mural e sinais de atividade em tempo real;
- contribuir para metricas de streak e conquistas.

### 4.3 Pedidos e comunidade

O sistema deve:

- cadastrar/listar pedidos;
- permitir apoiar e comentar pedidos;
- notificar o autor quando houver apoio;
- suportar interacao comunitaria (parcerias, ecos, engajamento).

### 4.4 Biblia e devocional

O sistema deve:

- oferecer leitura biblica completa;
- disponibilizar busca textual, favoritos, destaques e notas;
- manter cache local para melhorar experiencia;
- exibir versiculos rotativos e devocional diario.

### 4.5 Painel administrativo

O sistema deve:

- gerenciar membros e papeis;
- configurar duracao de turnos;
- operar anuncios e mobilizacoes;
- gerenciar igrejas e vinculos de lideranca;
- configurar webhooks operacionais.

### 4.6 Documentos de Alvos de Oracao

O sistema deve:

- permitir upload de PDF/DOCX no admin;
- enviar arquivo para Google Drive via Edge Function;
- salvar link compartilhavel e refletir em tempo real para usuarios;
- respeitar restricoes por igreja para lideres.

---

## 5) Requisitos Nao Funcionais

### 5.1 Disponibilidade e confiabilidade

- App publico deve permanecer acessivel continuamente.
- Falhas de deploy nao devem derrubar instancia em execucao.
- Deploy deve ter lock para evitar execucoes concorrentes.

### 5.2 Performance

- Atualizacoes criticas de reserva/check-in devem ser perceptivelmente quase em tempo real.
- Tabelas com potencial de crescimento devem usar limites/paginacao.
- Build de producao deve gerar bundle otimizado com cache eficiente.

### 5.3 Seguranca

- Secrets nao podem ficar hardcoded em codigo versionado.
- Webhook de deploy deve validar assinatura HMAC.
- RLS deve proteger dados por perfil/igreja.
- CORS restrito nas Edge Functions.

### 5.4 Auditabilidade

- Logs de webhook e deploy precisam permitir diagnostico de erro.
- Historico de deploy deve ficar registrado em arquivo dedicado.

---

## 6) Arquitetura Tecnica

### 6.1 Frontend

- React 18 + Vite + TypeScript + Tailwind + shadcn/ui.
- React Router para navegacao.
- TanStack Query para cache e sincronizacao de dados.
- PWA com manifest, icones e fluxo de instalacao.

### 6.2 Backend e dados

- Supabase (Auth, Postgres, Realtime, Storage, Edge Functions).
- Tabelas principais: perfis, papeis, reservas, logs de oracao, pedidos, documentos, etc.
- Integracoes:
  - Google Drive (upload de documentos);
  - Evolution API (fluxos WhatsApp onde aplicavel).

### 6.3 Realtime

- Eventos de reserva/check-in propagados via canais Realtime.
- Listeners globais no app para mobilizacao e notificacoes.

### 6.4 Deploy e operacao

- App hospedado em VPS com Docker Swarm (`torredeoracao_web`).
- Webhook HTTP local (`/deploy`) dispara script de deploy.
- Script executa sincronizacao de codigo, instalacao, build, imagem Docker e update de servico.

---

## 7) Fluxos Criticos (E2E)

### 7.1 Fluxo de reserva e cobertura

1. Usuario abre Torre e seleciona slot.
2. Sistema valida estado/permite reserva.
3. Reserva e persistida.
4. UI de todos participantes atualiza em tempo real.
5. Alertas de mobilizacao podem ser disparados para slots vagos.

### 7.2 Fluxo de check-in

1. Usuario acessa check-in no horario do turno.
2. Registro de oracao e salvo.
3. Mural/indicadores atualizam em tempo real.
4. Streak e conquistas sao recalculados.

### 7.3 Fluxo de upload de documento

1. Admin/leader seleciona arquivo.
2. Edge Function envia ao Drive e publica permissao.
3. Link e salvo em tabela de documentos.
4. Componente de Alvos exibe item para comunidade.

### 7.4 Fluxo de deploy automatico

1. Push no branch alvo.
2. GitHub envia webhook assinado.
3. Servico valida assinatura e evento.
4. Script de deploy e executado.
5. Swarm atualiza servico e verifica convergencia.

---

## 8) Politicas de Dados e Integridade

1. Operacoes externas (ex.: Drive) devem ter rollback compensatorio quando persistencia local falhar.
2. Nao permitir queries ilimitadas em tabelas de alto crescimento.
3. Segredos sensiveis devem ficar em variaveis de ambiente/secret manager.
4. `.env` e derivados devem permanecer fora de versionamento.

---

## 9) Seguranca Operacional

### 9.1 Webhook de deploy

- Validacao obrigatoria de `X-Hub-Signature-256`.
- Secret em `EnvironmentFile` do systemd.
- Endpoint de saude separado (`/health`).
- Logs com contexto de delivery/event/ref e saida do script.

### 9.2 Supabase e Edge Functions

- RLS habilitado e revisado por tabela.
- CORS sem wildcard em ambientes produtivos.
- Validacoes de erro sem mascaramento de causa raiz.

---

## 10) Qualidade, Testes e Gate de Release

### 10.1 Gate minimo

- `lint` sem erros bloqueantes.
- `typecheck` sem erros.
- testes unitarios essenciais passando.
- sem regressao em fluxos criticos:
  - reserva/check-in;
  - pedidos e notificacoes;
  - upload de documentos;
  - deploy automatizado.

### 10.2 Coberturas prioritarias

- streak e conquistas (regras de negocio);
- funcoes de transformacao de dados;
- regras de permissao por role/church.

---

## 11) Observabilidade e Operacao

### 11.1 Logs

- `journalctl` para servico webhook.
- log dedicado de deploy em `/var/log/deploy-torredeoracao.log`.

### 11.2 Comandos operacionais essenciais

- status servico webhook;
- leitura de logs recentes;
- healthcheck local do webhook;
- status do servico swarm e tasks.

### 11.3 Incidentes comuns mapeados

- lockfile fora de sync quebrando `npm ci`;
- payload webhook em formato incorreto;
- falha de assinatura por secret desatualizado.

---

## 12) Riscos Atuais

1. Dependencia de lockfile consistente para fluxo ideal de install.
2. Crescimento de bundle JS impactando carregamento inicial.
3. Dependencia de servicos externos (Drive/Cloudflare/GitHub) em fluxos criticos.

---

## 13) Roadmap Sugerido

### Curto prazo (1-2 sprints)

- normalizar `package-lock.json` no repositorio principal;
- consolidar runbook de incidentes e checklist de release;
- reduzir ruido de logs e padronizar niveis.

### Medio prazo (3-6 sprints)

- evoluir estrategia de code splitting;
- aprimorar dashboards de cobertura/oracao;
- ampliar testes de integracao para fluxos admin.

### Longo prazo

- trilha de analytics de engajamento espiritual e operacional;
- automacoes de alerta proativas (falha de deploy, queda de cobertura).

---

## 14) Criterios de Aceite desta SPEC

Esta SPEC e considerada valida quando:

1. equipe reconhece este documento como referencia unica (produto + tecnica);
2. backlog e PRs passam a citar secoes desta SPEC;
3. operacao de deploy segue o fluxo assinado documentado;
4. revisao periodica (mensal ou por release) atualiza versao e decisoes arquiteturais.

---

## 15) Anexos de referencia

- `README.md` (funcionalidades e estrutura atual)
- `QA.md` (achados tecnicos e correcoes)
- `drive-documentos.md` (setup Google Drive)
- `DEPLOY_AUTOMATICO_WEBHOOK.md` (runbook de deploy automatico)

