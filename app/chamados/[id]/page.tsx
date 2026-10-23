'use client';

import { useEffect, useState } from 'react';
import { Layout } from '@/components/Layout';
import { useParams, useSearchParams } from 'next/navigation';
import{ useRouter } from 'next/navigation';
import { MdArrowBack, MdContentCopy } from 'react-icons/md';
import { useSession } from "next-auth/react";
import { TicketActions } from '@/components/TicketActions';
import { Toast } from '@/components/Toast';
import { ConfirmModal } from '@/components/ConfirmModal';
import { WarningModal } from '@/components/WarningModal';
import { MdPriorityHigh } from 'react-icons/md';
import { CancelModal } from '@/components/CancelModal';
import { MdWarningAmber, MdWhatsapp } from "react-icons/md";

type TicketStatus = 'open' | 'in_progress' | 'closed' | 'cancelled';

type Ticket = {
  id: number;
  company: string;
  cnpj: string;
  requester: string;
  requester_email: string;
  requester_phone: string;
  responsible?: string | null;
  product: string;
  produto_id?: number;
  description: string;
  opened_at: string;
  closed_at?: string | null;
  updated_at: string;
  status: TicketStatus;
  atendimento_tipo: string | null;
  responsavel_id: number;
  classificacao_id: number;
  prioridade: string;
  motivo_cancelamento?: string | null;
};

type Comment = {
  id: number;
  autor: string;
  mensagem: string;
  created_at: string;
};

function buildWhatsappLink(ticket: Ticket): string | null {
  let phone = (ticket.requester_phone ?? '').replace(/\D/g, '');
  if (!phone) return null;

  // sem DDI (DDD + número = 10 ou 11 dígitos) -> adiciona 55
  if (phone.length === 10 || phone.length === 11) phone = '55' + phone;

  const solicitante = ticket.requester;
  const nome = ticket.responsible;
  const apresentacao = `Faço parte da equipe SGBras e vou te auxiliar com seu chamado.`;

  const saudacao = nome
    ? `*${nome}:* Olá, ${solicitante}! ${apresentacao}`
    : `Olá! ${apresentacao}`;

  const descricao =
    ticket.description.length > 500
      ? ticket.description.slice(0, 500) + '...'
      : ticket.description;

  const text =
    `${saudacao}\n` +
    '\n' +
    `*Chamado:* ${ticket.id}\n` +
    `*Produto:* ${ticket.product}\n` +
    `*Solicitação:* ${descricao}`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export default function ChamadoPage() {
  const { data: session } = useSession();
  const isCliente = session?.user.role === "cliente";
  const hasActions = !isCliente;

  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const searchParams = useSearchParams();
  const from = searchParams.get('from');

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [type, setType] = useState<string>('');
  const [novoResponsavel, setNovoResponsavel] = useState<string>('');
  const [novoProduto, setNovoProduto] = useState<string>('');

  const [error, setError] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [assuming, setAssuming] = useState(false);
  const [closing, setClosing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [showCommentBox, setShowCommentBox] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [showWarningModal, setShowWarningModal] = useState(false);
  
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [editToast, setEditToast] = useState(false);
  const [copyToast, setCopyToast] = useState(false);
  const [cancelToast, setCancelToast] = useState(false);
  const [showTypeMessage, setShowTypeMessage] = useState(false);

  const temPrioridade = ticket?.prioridade === '1';
  const emAtendimento = ticket?.status === "in_progress";

  useEffect(() => {
    if (!id) return;

    async function fetchTicket() {
      try {
        const res = await fetch(`/api/chamados/${id}`);

        if (!res.ok) {
          throw new Error('Erro ao buscar chamado');
        }

        const data = await res.json();
        setTicket(data);

      } catch (err) {
        setError('Não foi possível carregar o chamado');
      } finally {
        setLoading(false);
      }
    }

    async function fetchComments() {
      const res = await fetch(`/api/chamados/${id}/comentario`);
      if (res.ok) {
        setComments(await res.json());
      }
    }

    fetchTicket();
    fetchComments();
  }, [id]);

  useEffect(() => {
    if (ticket) {
      setType(ticket.classificacao_id ? String(ticket.classificacao_id) : '');
    }
  },[ticket]);

  useEffect(() => {
    if (ticket) {
      setNovoResponsavel(ticket.responsavel_id ? String(ticket.responsavel_id) : '');
    }
  }, [editing, ticket]);

  useEffect(() => {
    if (ticket) {
      setNovoProduto(ticket.produto_id ? String(ticket.produto_id) : '');
    }
  }, [editing, ticket]);

  if (loading) {
    return (
      <Layout>
        <p className="text-gray-500">Carregando chamado...</p>
      </Layout>
    );
  }

  if (error || !ticket) {
    return (
      <Layout>
        <p className="text-red-500">{error ?? 'Chamado não encontrado'}</p>
      </Layout>
    );
  }

  const canWhatsapp =
    session?.user.role === 'admin' || session?.user.role === 'atendente';
  const whatsappLink = canWhatsapp ? buildWhatsappLink(ticket) : null;

  async function handleAssume(){
    if (!session || isCliente) return;

    if(!type) {
      setShowTypeMessage(true);
      return;
    }

    try{
      setAssuming(true);
      const res = await fetch(`/api/chamados/${id}/assumir`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tipoAtendimento: Number(type),
        }),
      });

      if(!res.ok){
        throw new Error();
      }

      const updated = await res.json();
      setTicket(updated);
      setType(String(updated.classificacao_id ?? type));
    }catch {
      alert('Erro ao assumir o chamado')
    }finally {
      setAssuming(false);
    }
  }

  async function handleAddComment() {
    if (!session || isCliente) return;
    if (!commentText.trim()) return;

    const res = await fetch(`/api/chamados/${id}/comentario`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mensagem: commentText }),
    });

    if (!res.ok) {
      alert('Erro ao salvar comentário');
      return;
    }

    setCommentText('');
    setShowCommentBox(false);

    const updated = await fetch(`/api/chamados/${id}/comentario`);
    setComments(await updated.json());
  }

  function handleRequestClose() {
    setShowCloseModal(true);
  }

  function handleCancelOrderMessage() {
    setShowCancelModal(true);
  }

  async function handleConfirmClose() {
    if (!session || isCliente) return;
    if(comments.length === 0) {
      setShowWarningModal(true);
      setShowCloseModal(false);
      return;
    }
    if(!ticket?.atendimento_tipo) {
      setShowCloseModal(false);
      setShowTypeMessage(true);
      return;
    }
    try {
      setClosing(true);

      const res = await fetch(`/api/chamados/${id}/encerrar`, {
        method: 'POST',
      });

      if (!res.ok) throw new Error();

      const updated = await res.json();
      setTicket(updated);

      setShowCloseModal(false);
      setShowToast(true);

      setTimeout(() => setShowToast(false), 3000);
    } catch {
      alert('Erro ao encerrar chamado');
    } finally {
      setClosing(false);
    }
  }

  async function handleCancelOrder(motivo: string) {
    if (!session || isCliente) return;

    try {
      setCancelling(true);

      const res = await fetch(`/api/chamados/${id}/cancelar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motivo }),
      });

      if (!res.ok) throw new Error();

      const updated = await res.json();
      setTicket(updated);

      setShowCancelModal(false);
      setCancelToast(true);
      setTimeout(() => setCancelToast(false), 3000);
    } catch {
      alert('Erro ao cancelar chamado');
    } finally {
      setCancelling(false);
    }
  }

  async function handleEdit() {
    if (!editing) {
      setEditing(true);
      setNovoResponsavel(ticket?.responsavel_id ? String(ticket.responsavel_id) : '');
      setType(String(ticket?.classificacao_id ?? ''));
      setNovoProduto(ticket?.product ? String(ticket.product) : '');
      return;
    }

    try {
      console.log('TYPE ANTES DO ENVIO:', type);
      const res = await fetch(`/api/chamados/${id}/editar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(novoResponsavel && { responsavel_id: Number(novoResponsavel) }),
          ...(type && { classificacao_id: Number(type) }),
          ...(novoProduto && { produto_id: Number(novoProduto) })
        }),
      });

      if (!res.ok) throw new Error();

      const updated = await res.json();
      console.log("TYPE:", type);
      console.log("CLASSIFICACAO:", updated.classificacao_id);
      console.log(updated.classificacao_id);
      console.log("PRODUTO:", updated.produto_id);
      setTicket(updated);
      setEditing(false);
      setEditToast(true);
      setTimeout(() => setEditToast(false), 3000);
    } catch {
      alert('Erro ao salvar alterações');
    }
  }

  function handleCancel() {
    setEditing(false);
    setNovoResponsavel(ticket?.responsavel_id ? String(ticket.responsavel_id) : '');
    setType(String(ticket?.classificacao_id ?? ''));
    setNovoProduto(ticket?.produto_id ? String(ticket.produto_id) : '');
  }

  async function handleCopyInfo() {
    const text = `*Chamado:* ${ticket?.id}\n*Produto:* ${ticket?.product}\n*Solicitação:* ${ticket?.description}`;

    try {
      await navigator.clipboard.writeText(text);
      setCopyToast(true);
      setTimeout(() => setCopyToast(false), 2000);
    } catch {
      alert('Erro ao copiar informações');
    }
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (from) {
                  router.push(from);
                } else {
                  router.push('/chamados');
                }
              }}
              className="flex items-center gap-1 text-gray-600 hover:bg-green-50 hover:text-green-700 transition-colors"
            >
              <MdArrowBack size={18} className="text-gray-600 hover:bg-[#3f7a49] hover:text-white rounded" />
            </button>
            <h1 className="text-xl font-semibold text-gray-400">
              Chamado {ticket.id}
            </h1>
            <StatusBadge status={ticket.status} />
            <button
              onClick={handleCopyInfo}
              className='p-1 rounded hover:bg-gray-200 transition text-gray-300'
              title="Copiar informações"
            >
              <MdContentCopy size={18} />
            </button>
            {temPrioridade && (
              <div 
                className="ml-2 flex items-center gap-1 rounded-full bg-red-600 px-3 py-1 text-white font-semibold text-sm"
                title="Chamado prioritário" 
              >
                <MdWarningAmber className="text-lg flex-shrink-0" />
                <span>Hot-line</span>
              </div>
            )}
          </div>
          
          {hasActions && (
            <TicketActions 
              status={ticket.status}
              onAssume={handleAssume}
              onClose={handleRequestClose}
              onAddComment={handleAddComment}
              assuming={assuming}
              closing={closing}
              onEdit={handleEdit}
              canEdit={!isCliente}
              editing={editing}
              onCancel={handleCancel}
              onCancelOrder={handleCancelOrderMessage}
              cancelling={cancelling}
            />  
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 bg-white p-4 rounded border text-gray-400">
          <Info label="Empresa" value={ticket.company} />
          <Info label="Data de Abertura" value={formatDateTime(ticket.opened_at)} />
          <Info label="CNPJ" value={ticket.cnpj} />
          <Info label="Início Atendimento" value={formatDateTime(ticket.updated_at)} />
          <Info label="Solicitante" value={ticket.requester} />
          <Info label="Data de Fechamento" value={formatDateTime(ticket.closed_at ?? '-')} />
          <Info label="Email" value={ticket.requester_email} />
          {!editing && (
            <Info label="Responsável" value={ticket.responsible ?? '-'} /> 
          )}
          {editing && (
            <div>  
              <h3 className="text-sm text-gray-500">Responsável</h3>
              <select
                value={novoResponsavel}
                onChange={(e) => setNovoResponsavel(e.target.value)}
                className="border rounded p-2 text-gray-600 text-sm"
              >
                <option value="">Selecione</option>
                <option value="5">Arthur Santos</option>
                <option value="6">João Pedro Alves</option>
                <option value="3">João Pedro Morais</option>
                <option value="1">Maria Fernanda Rabelo</option>
                <option value="2">Matheus Campos</option>
              </select>

            </div>  
          )}
          <div>
            <span className="text-sm text-gray-500">Telefone</span>
            <div className="flex items-center gap-2">
              <p className="font-medium">{ticket.requester_phone}</p>
              {emAtendimento && whatsappLink && (
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Chamar no WhatsApp"
                  className="p-1 rounded text-green-600 hover:bg-green-50 transition"
                >
                  <MdWhatsapp size={18} />
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded border">
          {!editing && (
            <div>
              <h3 className="font-semibold mb-2 text-gray-700">Produto</h3>
              <p className="text-gray-700 text-sm pb-4">{ticket.product}</p>
            </div>
          )}
          {editing && (
            <div>
              <h3 className="font-semibold mb-2 text-gray-700">Produto</h3>
              <select
                value={novoProduto}
                onChange={(e) => setNovoProduto(e.target.value)}
                className="w-full border rounded p-2 text-gray-600"
              >
                <option value="">Selecione o produto</option>
                <option value="3">Auxiliar de Bordo</option>
                <option value="7">Bloqueador - SW403</option>
                <option value="5">Galileosky</option>
                <option value="1">Leitor RFID</option>
                <option value="4">Mão Amiga</option>
                <option value="12">NC-150</option>
                <option value="6">Sensor de Fadiga - SF04A</option>
                <option value="9">Sensor de Temperatura</option>
                <option value="8">SW101</option>
                <option value="2">Teclado</option>
                <option value="10">Telemetria</option>
                <option value="11">Outro</option>
              </select>
            </div>
          )}
          <h3 className="font-semibold mb-2 text-gray-700">Solicitação</h3>
          <p
            className="text-gray-700 text-sm pb-4 whitespace-pre-wrap"
            style={{ overflowWrap: "anywhere" }}
          >
            {ticket.description}
          </p>
          {ticket.status === 'cancelled' && (
            <div>
              <h3 className='font-semibold mb-2 text-gray-700'>Motivo do Cancelamento</h3>
              <p className='text-gray-700 text-sm pb-4'>{ticket.motivo_cancelamento ?? '-'}</p>
            </div>
          )}
          {hasActions && ticket.status === 'open' && (
            <div>  
              <h3 className="font-semibold mb-2 text-gray-700">Tipo de Atendimento
                <span className='text-red-500'> *</span>
              </h3>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="border rounded p-2 text-gray-600 text-sm"
              >
                <option value="">Selecione</option>
                <option value="1">Configuração</option>
                <option value="7">Dúvida</option> 
                <option value="2">Erro Operacional</option>
                <option value="8">Erro Hardware</option> 
                <option value="10">Integração</option>
                <option value="11">Manutenção</option>
                <option value="12">Rede CAN</option>
                <option value="4">Script - Desenvolvimento</option>
                <option value="9">Script - Alteração</option>
                <option value="3">Telemetria</option>
                <option value="5">Treinamento</option>
                
              </select>
            </div>  
          )}
          {hasActions && ticket.status !== 'open' && !editing && (
            <div>  
              <h3 className="font-semibold mb-2 text-gray-700">Tipo de Atendimento</h3> 
              <p className="text-gray-700 text-sm pb-1">{ticket.atendimento_tipo ?? '-'}</p>
            </div>  
          )} 
          {hasActions && editing && ticket.status == 'in_progress' && (
            <div>  
              <h3 className="font-semibold mb-2 text-gray-700">Tipo de Atendimento</h3>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="border rounded p-2 text-gray-600 text-sm"
              >
                <option value="">Selecione</option>
                <option value="1">Configuração</option>
                <option value="7">Dúvida</option> 
                <option value="2">Erro Operacional</option>
                <option value="8">Erro Hardware</option> 
                <option value="10">Integração</option>
                <option value="11">Manutenção</option>
                <option value="12">Rede CAN</option>
                <option value="4">Script - Desenvolvimento</option>
                <option value="9">Script - Alteração</option>
                <option value="3">Telemetria</option>
                <option value="5">Treinamento</option>
              </select>
            </div>  
          )}
        </div>    

        {hasActions && (
          <div className="bg-white p-4 rounded border">
            <div className="flex itens-center justify-between">
              <h3 className="font-semibold mb-2 text-gray-700">Comentários</h3>
            
              {!['closed', 'cancelled'].includes(ticket.status) && hasActions && (
                <button 
                  onClick={() => setShowCommentBox(true)}
                  className="bg-green-600 mt-3 text-sm text-white-700 font-medium rounded px-3 py-1"
                  >
                    Novo comentário
                </button>
              )}
            </div>
            
            {comments.length === 0 ? (
              <p className="text-sm text-gray-500 pt-4">
                Nenhum comentário.
              </p>
            ) : (
              <div className="space-y-3">
                {comments.map((c) => (
                  <div key={c.id} className="text-gray-700 text-sm gap-1">
                    <div className="text-gray-700 text-sm flex gap-1">
                      <strong>{c.autor}</strong>{' '}
                      <span className="text-gray-400 text-sm flex">
                        {formatDateTime(c.created_at)}
                        <p>: </p>
                        
                      </span>
                    </div>
                    <p className="text-gray-600 ">{c.mensagem}</p>
                  </div>
                  
                ))}
              </div>
            )}

            {showCommentBox && (
              <div className="mt-4">
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="w-full border rounded p-2 text-sm text-gray-500"
                  placeholder="Digite seu comentário..."
                />

                <div className="flex justify-end gap-2 mt-2">
                  <button
                    onClick={() => setShowCommentBox(false)}
                    className="text-sm px-3 py-1 border rounded bg-red-500"
                  >
                    Cancelar
                  </button>

                  <button
                    onClick={handleAddComment}
                    className="text-sm px-3 py-1 bg-green-600 text-white rounded"
                  >
                    Salvar comentário
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        open={showCloseModal}
        title="Encerrar chamado"
        message={`Deseja realmente encerrar o chamado ${ticket.id}?`}
        confirmText="Encerrar"
        loading={closing}
        onConfirm={handleConfirmClose}
        onCancel={() => setShowCloseModal(false)}
      />

      <Toast
        show={showToast}
        message={`O chamado ${ticket.id} foi encerrado com sucesso.`}
      />

      <CancelModal
        open={showCancelModal}
        title={`Cancelar chamado ${ticket.id}`}
        loading={cancelling}        
        onConfirm={handleCancelOrder}
        onCancel={() => setShowCancelModal(false)}
      />

      <Toast
        show={cancelToast}
        message={`O chamado ${ticket.id} foi cancelado.`}
      />

      <WarningModal
        open={showWarningModal}
        title="Aviso"
        message={'É necessário adicionar pelo menos um comentário para encerrar o chamado.'}
        okText='Ok'
        onOk={() => setShowWarningModal(false)}
      />

      <Toast
        show={editToast}
        message={`Alterações salvas com sucesso!`}
      />

      <Toast
        show={copyToast}
        message={`Informações copiadas!`}
      />

      <WarningModal
        open={showTypeMessage}
        title="Aviso"
        message={'Informe o tipo de atendimento.'}
        okText='Ok'
        onOk={() => setShowTypeMessage(false)}
      />
    </Layout>
  );
}

export function StatusBadge({ status }: { status: TicketStatus }) {
  const styles = {
    open: 'border-red-500 text-red-600',
    in_progress: 'border-yellow-500 text-yellow-600',
    closed: 'border-green-500 text-green-600',
    cancelled: 'border-gray-500 text-gray-600'
  };

  const label = {
    open: 'Aberto',
    in_progress: 'Em andamento',
    closed: 'Fechado',
    cancelled: 'Cancelado'
  };

  return (
    <span
      className={`px-3 py-1 border rounded text-sm ${styles[status]}`}
    >
      {label[status]}
    </span>
  );
}

export function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-sm text-gray-500">{label}</span>
      <p className="font-medium">{value}</p>
    </div>
  );
}

function formatDateTime(dateString?: string | null) {
  if (!dateString) return '-';

  const date = new Date(dateString);

  if (isNaN(date.getTime())) {
    return '-';
  }

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();

  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}