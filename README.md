# AI Assistant - ChatGPT Clone

A ChatGPT-like web application powered by **Claude Opus** via [AgentRouter](https://agentrouter.org). Built with Next.js 16, Tailwind CSS, and deployed on Vercel.

![AI Assistant](https://img.shields.io/badge/Model-Claude%20Opus-purple)
![Next.js](https://img.shields.io/badge/Next.js-16-black)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-blue)

## Features

- ChatGPT-like dark theme UI
- Real-time streaming responses
- Chat history stored in localStorage
- Sidebar with conversation management
- Markdown rendering (code blocks, lists, tables, etc.)
- Responsive design (mobile & desktop)
- Powered by AgentRouter API with Claude Opus model

## Getting Started

### Prerequisites

- Node.js 20+
- An [AgentRouter](https://agentrouter.org) API key

### Installation

```bash
# Clone the repository
git clone https://github.com/zakiakaidzan/chatgpt-clone.git
cd chatgpt-clone

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local and add your AgentRouter API key

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables

| Variable | Description | Default |
|---|---|---|
| `AGENTROUTER_API_KEY` | Your AgentRouter API key | Required |
| `AGENTROUTER_BASE_URL` | AgentRouter API base URL | `https://agentrouter.org/v1` |
| `AGENTROUTER_MODEL` | AI model to use | `claude-opus-4-6` |

## Deploy on Vercel

1. Push this repo to your GitHub
2. Go to [vercel.com](https://vercel.com) and import the repo
3. Add the environment variables in Vercel project settings:
   - `AGENTROUTER_API_KEY` = your API key
   - `AGENTROUTER_BASE_URL` = `https://agentrouter.org/v1`
   - `AGENTROUTER_MODEL` = `claude-opus-4-6`
4. Deploy!

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Styling**: Tailwind CSS v4
- **AI Backend**: AgentRouter (OpenAI-compatible API)
- **Model**: Claude Opus (`claude-opus-4-6`)
- **Deployment**: Vercel
