'use client';

type Props = {
  status: "open" | "in_progress" | "closed" | 'cancelled';
  onAssume: () => void;
  onClose: () => void;
  onAddComment: () => void;
  assuming?: boolean;
  closing?: boolean;
  onEdit: () => void;
  canEdit?: boolean;
  editing?: boolean;
  onCancel?: () => void;
  onCancelOrder: () => void;
  cancelling?: boolean;
};

export function TicketActions({
  status,
  onAssume,
  onClose,
  onAddComment,
  assuming,
  closing,
  onEdit,
  canEdit,
  editing,
  onCancel,
  onCancelOrder,
  cancelling,
}: Props) {
  if (status === "closed" || status === 'cancelled') return null;

  return (
    <div className="flex gap-2">
      {status === "open" && (
        <button
          onClick={onAssume}
          disabled={assuming}
          className={`text-white px-4 py-2 rounded
             ${assuming ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600'}
            `}
        >
          {assuming ? 'Assumindo...' : 'Assumir'}
        </button>
      )}

      {canEdit && !editing && status === 'in_progress' && (
        <button
          onClick={onEdit}
          className="px-4 py-1.5 bg-[#3f7a49] text-white rounded text"
        >
          Editar
        </button>
      )}

      {canEdit && editing && (
        <>
          <button onClick={onEdit} className="px-4 py-2 rounded bg-blue-600 text-white">
            Salvar
          </button>
          <button onClick={onCancel} className="px-4 py-2 rounded bg-red-600 order">
            Cancelar
          </button>
        </>
      )}

      {status === "in_progress" && (
        <>
          <button
            onClick={onCancelOrder}
            disabled={cancelling || closing || editing}
            className={`px-4 py-2 rounded
              ${cancelling || closing || editing
                ? 'border border-gray-400 text-gray-400 cursor-not-allowed'
                : 'border text-red-600'
              }
            `}
          >
            {cancelling ? 'Cancelando...' : 'Cancelar chamado'}
          </button>
          <button
            onClick={onClose}
            disabled={closing || editing}
            className={`px-4 py-2 rounded
              ${closing || editing
                ? 'border border-gray-400 text-gray-400 cursor-not-allowed'
                : 'bg-red-600 text-white-600'
              }
            `}
          >
            {closing ? 'Encerrando...' : 'Encerrar chamado'}
          </button>
        </>
      )}
    </div>
  );
}
