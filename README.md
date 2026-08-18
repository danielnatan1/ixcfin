# IXCFIN 💳

> **Console financeiro integrado ao IXC Provedor**. Gerencie pagamentos, clientes, boletos e relatórios em um único lugar, com segurança em primeiro lugar.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/-TypeScript-007ACC?style=flat&logo=typescript&logoColor=white)](#)
[![React](https://img.shields.io/badge/-React%2019-61DAFB?style=flat&logo=react&logoColor=black)](#)
[![TanStack](https://img.shields.io/badge/-TanStack%20Start-white?style=flat&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDE2IDE2Ij48cmVjdCB3aWR0aD0iMTYiIGhlaWdodD0iMTYiIGZpbGw9IiNGRjZCNjQiLz48L3N2Zz4=)](#)

## ✨ Features

- 🎯 **Dashboard** com KPIs em tempo real
- 💳 **Gerenciamento de Pagamentos** com histórico e status
- 👥 **Cadastro de Clientes** com integração IXC
- 📄 **Emissão de Boletos** com rastreamento
- 📊 **Relatórios Financeiros** com gráficos interativos
- 🔐 **Segurança em Primeiro Lugar**
  - Autenticação JWT com rate limiting
  - Headers de segurança (CSP, HSTS, etc)
  - Sanitização de output contra XSS
  - Validação CORS
  - Logging de eventos de segurança
- 🎨 **Dark Mode Nativo**
- ♿ **Acessível** (Radix UI + ARIA)
- 📱 **Responsive Design**

## 🛠️ Stack

| Camada | Tecnologia |
|--------|-----------|
| **Frontend** | React 19 + TypeScript + TanStack Router |
| **Backend** | Node.js + TanStack Start (Nitro) |
| **Styling** | Tailwind CSS v4 + shadcn/ui |
| **State** | React Query + TanStack Router |
| **Components** | Radix UI + Lucide Icons |
| **Validation** | Zod |
| **Database** | Redis (rate limiting, cache) |

## 🚀 Quick Start

### Pré-requisitos

- Node.js 20+
- npm ou yarn
- Redis (para rate limiting em produção)

### Instalação

```bash
# 1. Clone o repositório
git clone https://github.com/seu-usuario/ixcfin.git
cd ixcfin

# 2. Instale dependências
npm install

# 3. Configure variáveis de ambiente
cp .env.example .env.local
# Edite .env.local com suas credenciais IXC

# 4. Inicie o servidor de desenvolvimento
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) no seu navegador.

## 🔧 Configuração

### Variáveis de Ambiente Obrigatórias

```env
# IXC API
VITE_IXC_API_URL=https://seu-dominio.com.br/webservice/v1/
VITE_IXC_API_KEY=id:seu_token_aqui

# Session Security
SESSION_SECRET=gerar_com_openssl_rand_-base64_32

# Redis (para rate limiting)
REDIS_URL=redis://localhost:6379
```

Veja [.env.example](./.env.example) para todas as opções.

## 📁 Estrutura do Projeto

```
src/
├── routes/                 # TanStack Router (file-based routing)
│   ├── __root.tsx         # Root layout
│   ├── index.tsx          # Home (redirect)
│   ├── auth.tsx           # Login page
│   └── _authenticated/    # Protected routes
│       ├── route.tsx      # Middleware para rotas protegidas
│       ├── dashboard.tsx  # Dashboard principal
│       ├── clientes/      # Gerenciamento de clientes
│       ├── pagamentos.tsx # Processamento de pagamentos
│       ├── boletos.tsx    # Emissão de boletos
│       └── relatorios.tsx # Relatórios financeiros
│
├── lib/                   # Lógica reutilizável
│   ├── auth*.ts          # Autenticação e sessão
│   ├── ixc*.ts           # Integração com API IXC
│   ├── security-*.ts     # Headers, CORS, CSRF, Logging
│   ├── permissions.ts    # RBAC (Role-Based Access)
│   ├── sanitize.ts       # Sanitização contra XSS
│   ├── rate-limit-redis.ts # Rate limiting distribuído
│   └── format.ts         # Formatação de valores (BRL, datas)
│
├── components/            # Componentes React reutilizáveis
│   ├── ui/               # shadcn/ui components
│   ├── app-shell.tsx     # Layout principal
│   ├── charts/           # Gráficos (Recharts)
│   └── forms/            # Forms customizados
│
├── contexts/              # React Context
│   └── access.tsx        # Context de autenticação + session timeout
│
├── contexts/
│   └── access.tsx        # Autenticação + Session Timeout
│
└── styles.css            # Tailwind CSS global

```

## 🔐 Segurança

Este projeto implementa **OWASP Top 10** security best practices:

### 1. **Autenticação & Autorização**
- ✅ JWT tokens com expiração de 60 minutos
- ✅ Rate limiting (5 tentativas / 15 min)
- ✅ RBAC com 4 roles: admin, supervisor, operator, viewer
- ✅ Session timeout com warning

### 2. **Proteção contra Ataques**
- ✅ **XSS**: Sanitização de output + CSP headers
- ✅ **CSRF**: CSRF tokens em POST/PUT/DELETE
- ✅ **SQL Injection**: Validação com Zod + Prepared Statements
- ✅ **Brute Force**: Rate limiting com Redis
- ✅ **Clickjacking**: X-Frame-Options = DENY

### 3. **Headers de Segurança**
- ✅ `Strict-Transport-Security` (HSTS)
- ✅ `Content-Security-Policy` (CSP)
- ✅ `X-Content-Type-Options` (MIME sniffing)
- ✅ `X-Frame-Options` (Clickjacking)
- ✅ `Referrer-Policy` (Privacidade)

### 4. **Logging & Auditoria**
- ✅ Eventos de login (sucesso/falha)
- ✅ Tentativas de acesso negado
- ✅ Modificações de dados
- ✅ Alertas para eventos críticos (Slack, Sentry, etc)

### 5. **Validação & Sanitização**
- ✅ Zod schemas para input validation
- ✅ DOMPurify para sanitização de HTML
- ✅ Escape de caracteres especiais
- ✅ Validação de URLs e emails

### 6. **CORS & CSP**
- ✅ CORS restrito a domínios configurados
- ✅ Content Security Policy com whitelist
- ✅ Proteção contra requisições cross-site

## 📖 Documentação

### Autenticação

```typescript
// Login
import { loginFn } from "@/lib/auth.functions";

const result = await loginFn({
  login: "usuario@example.com",
  senha: "senha123",
});

const { token, login, nome } = result;
// Token é armazenado automaticamente
```

### Usando Componentes Protegidos

```typescript
import { useAccess } from "@/contexts/access";
import { hasPermission } from "@/lib/permissions";

function Dashboard() {
  const user = useAccess();

  if (!hasPermission(user, "view_dashboard")) {
    return <div>Acesso negado</div>;
  }

  return <div>Dashboard</div>;
}
```

### Chamadas ServerFn com Autenticação

```typescript
import { createServerFn } from "@tanstack/react-start";
import { requireIxcSession } from "@/lib/auth.functions";
import { requirePermission } from "@/lib/permissions";

export const deletePaymentFn = createServerFn({ method: "DELETE" })
  .middleware([requireIxcSession])
  .handler(async ({ context, data }) => {
    // Validar permissão
    requirePermission("delete_pagamentos")(context.ixcUser);

    // Processar...
  });
```

## 🧪 Testing

```bash
# Executar testes
npm run test

# Com coverage
npm run test:coverage

# Watch mode
npm run test:watch
```

## 📊 Lint & Format

```bash
# Lint
npm run lint

# Fix lint issues
npm run lint:fix

# Format code
npm run format
```

## 🚀 Build & Deploy

```bash
# Build para produção
npm run build

# Preview do build
npm run preview

# Deploy para Vercel (recomendado)
vercel deploy
```

### Requisitos de Produção

1. **Environment Variables**: Configure todas em `.env.local`
2. **Redis**: Use serviço gerenciado (Upstash, Redis Cloud)
3. **HTTPS**: Sempre use HTTPS em produção
4. **CORS**: Configure `ALLOWED_ORIGINS` corretamente
5. **Monitoring**: Integre com Sentry, DataDog, etc

## 🤝 Contribuindo

Contribuições são bem-vindas! Por favor:

1. Fork o projeto
2. Crie uma branch para sua feature (`git checkout -b feature/AmazingFeature`)
3. Commit suas mudanças (`git commit -m 'Add AmazingFeature'`)
4. Push para a branch (`git push origin feature/AmazingFeature`)
5. Abra um Pull Request

## 📝 Licença

Este projeto está licenciado sob MIT License - veja [LICENSE](./LICENSE) para detalhes.

## 💬 Suporte

Encontrou um bug? Tem uma pergunta?

- 🐛 [Abra uma issue] https://github.com/danielnatan1
- 💬 [Discussões] https://github.com/danielnatan1
- 📧 Email: rochanatan2019@gmail.com

## 🙏 Agradecimentos

- [TanStack](https://tanstack.com) - React Router, Query, Start
- [shadcn/ui](https://ui.shadcn.com/) - Beautiful components
- [Tailwind CSS](https://tailwindcss.com/) - Utility-first CSS
- [IXC Provedor](https://ixc.com.br) - Integração

---

**Desenvolvido com ❤️ para melhorar a gestão financeira de provedores**
