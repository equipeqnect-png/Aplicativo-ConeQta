import React, { useState, useEffect } from 'react';
import { X, AlertTriangle, Lock, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { AppUser, AppProblemReport } from '../types';
import { problemReportsService } from '../services/supabaseClient';

interface ReportProblemModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AppUser | null;
  pageContext: string;
}

const PROBLEM_CATEGORIES: Array<{
  id: AppProblemReport['category'];
  label: string;
}> = [
  { id: 'erro_tecnico', label: 'Erro técnico ou travamento' },
  { id: 'cadastro_login', label: 'Cadastro ou acesso (Login)' },
  { id: 'catalogo_produtos', label: 'Catálogo, produtos ou serviços' },
  { id: 'perfil_fotos', label: 'Perfil ou envio de fotos' },
  { id: 'outro', label: 'Outro problema no aplicativo' },
];

export const ReportProblemModal: React.FC<ReportProblemModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  pageContext,
}) => {
  const [reporterName, setReporterName] = useState(currentUser?.name || '');
  const [reporterEmail, setReporterEmail] = useState(currentUser?.email || '');
  const [category, setCategory] = useState<AppProblemReport['category']>('erro_tecnico');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setReporterName(currentUser?.name || '');
      setReporterEmail(currentUser?.email || '');
      setCategory('erro_tecnico');
      setDescription('');
      setError('');
      setSubmitted(false);
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!description.trim()) {
      setError('Descreva o problema encontrado para que possamos analisá-lo.');
      return;
    }

    setIsSubmitting(true);
    try {
      const report: AppProblemReport = {
        id: `prob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        reporterId: currentUser?.id,
        reporterName: reporterName.trim() || currentUser?.name || 'Visitante ConeQta',
        reporterEmail: reporterEmail.trim() || currentUser?.email || undefined,
        reporterRole: currentUser?.role || 'visitante',
        category,
        pageContext,
        description: description.trim(),
        createdAt: new Date().toISOString(),
        status: 'novo',
      };

      await problemReportsService.add(report);
      setSubmitted(true);
    } catch {
      setError('Não foi possível enviar o relato agora. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-stone-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-stone-900 font-serif text-lg leading-tight">
                Relatar Problema
              </h3>
              <p className="text-[11px] text-stone-500">
                Ajude a equipe a corrigir falhas de funcionamento do aplicativo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-stone-100 flex items-center justify-center text-stone-400 hover:text-stone-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="text-center space-y-4 py-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h4 className="text-lg font-bold font-serif text-stone-900">
              Problema relatado com sucesso!
            </h4>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed max-w-sm mx-auto">
              Sua mensagem foi enviada com segurança e poderá ser visualizada exclusivamente pelo administrador no Painel Administrativo.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 bg-[#1F6B38] hover:bg-[#18532B] text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3 bg-stone-50 border border-stone-200 rounded-2xl flex items-start gap-2.5 text-xs text-stone-600">
              <Lock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                Relato confidencial: apenas o <strong>administrador</strong> do ConeQta tem acesso para visualizar e analisar estas mensagens.
              </span>
            </div>

            {!currentUser && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-stone-600 uppercase mb-1">
                    Seu Nome (Opcional)
                  </label>
                  <input
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="Ex: Maria Silva"
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-stone-600 uppercase mb-1">
                    E-mail para Retorno (Opcional)
                  </label>
                  <input
                    type="email"
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    placeholder="seu@email.com"
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 focus:bg-white focus:outline-hidden focus:border-emerald-700"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold text-stone-600 uppercase mb-1">
                Tipo de Problema *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AppProblemReport['category'])}
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-800 font-semibold focus:bg-white focus:outline-hidden focus:border-emerald-700"
              >
                {PROBLEM_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-problem-description"
                className="block text-[10px] font-bold text-stone-600 uppercase mb-1"
              >
                Descreva o que aconteceu *
              </label>
              <textarea
                id="report-problem-description"
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explique qual tela você estava usando, o que tentou fazer e qual erro apareceu..."
                className="w-full p-3.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs sm:text-sm text-stone-800 focus:bg-white focus:outline-hidden focus:border-emerald-700"
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                id="btn-submit-problem-report"
                disabled={isSubmitting}
                className="flex-1 py-2.5 bg-[#1F6B38] hover:bg-[#18532B] disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{isSubmitting ? 'Enviando...' : 'Enviar Relato'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
