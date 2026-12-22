import NextAuth, { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcrypt";
import { db } from "@/lib/db";
import {
  SESSAO_DURACAO_SEGUNDOS,
  SESSAO_REVALIDAR_SEGUNDOS,
  sessaoExpirada,
} from "@/lib/sessao";

// Busca o estado atual do usuário no banco para revalidar a sessão.
async function buscarUsuarioAtual(id: string) {
  const [rows]: any = await db.query(`
    SELECT
      u.id, u.nome, u.telefone, u.role, u.ativo, u.empresa_id,
      e.nome AS empresa_nome,
      IF(
        e.prioridade = '1'
        AND (e.data_inicio_prioridade IS NULL OR e.data_inicio_prioridade <= CURDATE())
        AND (e.data_fim_prioridade IS NULL OR e.data_fim_prioridade >= CURDATE()),
        '1', '0'
      ) AS empresa_prioridade
    FROM usuarios u
    JOIN empresas e ON e.id = u.empresa_id
    WHERE u.id = ?
    LIMIT 1
  `, [id]);
  return rows[0];
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Senha", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password){
          console.log("❌ Email ou senha não vieram");
          return null;
        }

        const [rows]: any = await db.query(`
          SELECT 
            u.*, 
            e.nome AS empresa_nome,
            IF(
              e.prioridade = '1'
              AND (e.data_inicio_prioridade IS NULL OR e.data_inicio_prioridade <= CURDATE())
              AND (e.data_fim_prioridade IS NULL OR e.data_fim_prioridade >= CURDATE()),
              '1', '0'
            ) AS empresa_prioridade
          FROM usuarios u
          JOIN empresas e ON e.id = u.empresa_id
          WHERE u.email = ?
          LIMIT 1
        `, [credentials.email]);

        const usuario = rows[0];
        if (!usuario) {
          console.log("❌ Usuário não encontrado");
          return null;
        }

        const senhaValida = await bcrypt.compare(
          credentials.password,
          usuario.senha_hash
        );

        console.log("SENHA VÁLIDA?", senhaValida);

        if (!senhaValida){
          console.log("❌ Senha inválida");
          return null;
        } 

        if (usuario.ativo !== 1) {
          console.log("❌ Usuário inativo");
          return null;
        }

        return {
          id: usuario.id.toString(),
          name: usuario.nome,
          email: usuario.email,
          phone: usuario.telefone,
          role: usuario.role as "admin" | "atendente" | "cliente",
          empresa_id: usuario.empresa_id,
          empresa_nome: usuario.empresa_nome,
          empresa_prioridade: usuario.empresa_prioridade,
        };
      },
    }),
  ],
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: SESSAO_DURACAO_SEGUNDOS,
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.empresa_id = (user as any).empresa_id;
        token.empresa_nome = (user as any).empresa_nome;
        token.empresa_prioridade = (user as any).empresa_prioridade;

        token.name = user.name;
        token.email = user.email;
        token.phone = (user as any).phone;

        const agora = Math.floor(Date.now() / 1000);
        token.loginAt = agora;
        token.checkedAt = agora;
        return token;
      }

      const agora = Math.floor(Date.now() / 1000);

      // Sessões antigas, de antes desta regra, passam a contar a partir de agora.
      if (typeof token.loginAt !== "number") token.loginAt = agora;

      // Lançar erro aqui faz o NextAuth apagar o cookie e encerrar a sessão.
      if (sessaoExpirada(token.loginAt)) {
        throw new Error("Sessão expirada");
      }

      const checkedAt = typeof token.checkedAt === "number" ? token.checkedAt : 0;
      if (agora - checkedAt >= SESSAO_REVALIDAR_SEGUNDOS) {
        const atual = await buscarUsuarioAtual(token.id as string);

        if (!atual || atual.ativo !== 1) {
          throw new Error("Usuário inativo ou removido");
        }

        token.role = atual.role;
        token.empresa_id = atual.empresa_id;
        token.empresa_nome = atual.empresa_nome;
        token.empresa_prioridade = atual.empresa_prioridade;
        token.name = atual.nome;
        token.phone = atual.telefone;
        token.checkedAt = agora;
      }

      return token;
    },
    async session({ session, token }) {
      session.user.id = token.id as string;
      session.user.role = token.role as any;
      session.user.empresa_id = token.empresa_id as number;
      session.user.empresa_nome = token.empresa_nome as string;
      session.user.empresa_prioridade = token.empresa_prioridade as string;

      session.user.name && (session.user.name = token.name as string);
      session.user.email = token.email as string;
      session.user.phone = token.phone as string;
      return session;
    },
  },
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };