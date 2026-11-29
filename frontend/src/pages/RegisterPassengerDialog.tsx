import { useState } from 'react';
import { runQuery } from '../api';
import ConfirmDialog from '../components/ConfirmDialog';

type RegisteredPassenger = {
  cod_passageiro: number;
  nome: string;
  cpf: string;
  nacionalidade: string;
  data_nascimento: string;
};

type RegisterPassengerDialogProps = {
  onRegistered: (passenger: RegisteredPassenger) => void;
  onClose: () => void;
};

const EMPTY_FORM = {
  nome: '',
  cpf: '',
  data_nascimento: '',
  nacionalidade: '',
};

export default function RegisterPassengerDialog({
  onRegistered,
  onClose,
}: RegisterPassengerDialogProps) {
  const [form, setForm] = useState(EMPTY_FORM);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  const cpfDigits = form.cpf.replace(/\D/g, '');
  const valid = form.nome.trim().length > 0
    && form.nome.trim().length <= 150
    && cpfDigits.length === 11
    && Boolean(form.data_nascimento)
    && form.nacionalidade.trim().length > 0
    && form.nacionalidade.trim().length <= 100;

  async function register() {
    const [passenger] = await runQuery<RegisteredPassenger>('registerPassenger', [
      form.nome.trim(),
      cpfDigits,
      form.data_nascimento,
      form.nacionalidade.trim(),
    ]);
    if (!passenger) {
      throw new Error('Informe dados válidos para cadastrar o passageiro.');
    }
    onRegistered(passenger);
  }

  return <ConfirmDialog
    title="Cadastrar passageiro"
    confirmLabel="Cadastrar passageiro"
    onConfirm={register}
    onClose={onClose}
    disabled={!valid}
    wide
  >
    <p>Informe os dados pessoais do novo passageiro. O código será gerado automaticamente.</p>
    <div className="form-grid">
      <label className="wide">Nome completo
        <input value={form.nome} onChange={(event) => update('nome', event.target.value)} maxLength={150} required />
      </label>
      <label>CPF
        <input value={form.cpf} onChange={(event) => update('cpf', event.target.value)} placeholder="000.000.000-00" inputMode="numeric" required />
      </label>
      <label>Data de nascimento
        <input type="date" value={form.data_nascimento} onChange={(event) => update('data_nascimento', event.target.value)} required />
      </label>
      <label className="wide">Nacionalidade
        <input value={form.nacionalidade} onChange={(event) => update('nacionalidade', event.target.value)} maxLength={100} required />
      </label>
    </div>
  </ConfirmDialog>;
}
