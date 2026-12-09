import React, { useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Copy,
  Clock3,
  Heart,
  LockKeyhole,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  UsersRound,
} from "lucide-react";

const AUTH_API = import.meta.env.VITE_AUTH_API_URL || "http://localhost:8001";
const RECORDS_API = import.meta.env.VITE_RECORDS_API_URL || "http://localhost:8002";
const emptyAnswers = {
  form_date: dateKey(new Date()),
  objective: [],
  previous_dlm: "",
  health: {},
  habits: {},
  image_consent: "",
  sessions: Array.from({ length: 10 }, () => ({ date: "", notes: "" })),
};

const healthQuestions = [
  ["medical_followup", "Acompanha-se com médico?"],
  ["medications", "Usa medicamentos?"],
  ["chronic_condition", "Possui doença crônica?"],
  ["thrombosis", "Já teve trombose ou embolia?"],
  ["heart_condition", "Possui doença cardíaca?"],
  ["kidney_condition", "Possui doença renal?"],
  ["circulatory_condition", "Possui varizes ou alteração circulatória?"],
  ["cancer", "Tem/teve câncer ou está em tratamento oncológico?"],
  ["acute_infection", "Infecção, febre ou inflamação aguda atualmente?"],
  ["recent_surgery", "Cirurgia ou procedimento recente?"],
  ["pregnancy", "Gestante ou suspeita de gestação?"],
  ["allergies", "Possui alergias?"],
  ["sudden_symptoms", "Dor, vermelhidão, calor local ou inchaço súbito/inexplicado?"],
];
const habitQuestions = [
  ["regular_bowel", "Funcionamento intestinal regular?"],
  ["physical_activity", "Pratica atividade física?"],
  ["smoking", "Fuma?"],
  ["alcohol", "Consome álcool?"],
  ["regular_cycle", "Ciclo menstrual regular?"],
  ["contraceptive", "Usa método contraceptivo?"],
  ["implants", "Marcapasso, prótese, placas ou pinos?"],
];
const objectiveChoices = ["Inchaço", "Bem-estar/relaxamento", "Pós-operatório", "Outro"];
const weekDays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function formatBrazilianPhone(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 11);
  if (digits.length === 0) return "";
  if (digits.length < 2) return `(${digits}`;
  if (digits.length === 2) return `(${digits})`;

  const areaCode = digits.slice(0, 2);
  const number = digits.slice(2);
  const prefixLength = digits.length > 10 ? 5 : 4;
  const prefix = number.slice(0, prefixLength);
  const suffix = number.slice(prefixLength);
  return `(${areaCode}) ${prefix}${suffix ? `-${suffix}` : ""}`;
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function monthRange(month) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  return { from: dateKey(first), to: dateKey(last) };
}

function Field({ label, value, onChange, type = "text", required = false, placeholder = "", min, max }) {
  return (
    <label className="field">
      <span>{label}{required && <i> *</i>}</span>
      <input
        type={type}
        value={type === "tel" ? formatBrazilianPhone(value) : value || ""}
        onChange={(event) => onChange(type === "tel" ? formatBrazilianPhone(event.target.value) : event.target.value)}
        inputMode={type === "tel" ? "tel" : undefined}
        required={required}
        placeholder={placeholder}
        min={min}
        max={max}
      />
    </label>
  );
}

function TextArea({ label, value, onChange, placeholder = "" }) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea value={value || ""} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} rows="3" />
    </label>
  );
}

function YesNo({ label, value, onChange, required = false }) {
  return (
    <fieldset className="yes-no">
      <legend>{label}{required && <i> *</i>}</legend>
      {["Sim", "Não"].map((choice) => (
        <label key={choice} className={value === choice ? "choice selected" : "choice"}>
          <input type="radio" name={label} value={choice} checked={value === choice} onChange={() => onChange(choice)} required={required} />
          {choice}
        </label>
      ))}
    </fieldset>
  );
}

function Section({ number, title, description, children }) {
  return (
    <section className="form-section">
      <div className="section-heading">
        <span className="section-number">{number}</span>
        <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
      </div>
      {children}
    </section>
  );
}

function App() {
  const [page, setPage] = useState("home");
  const [answers, setAnswers] = useState(emptyAnswers);
  const [receipt, setReceipt] = useState(sessionStorage.getItem("fabi_receipt") || "");
  const [receiptInput, setReceiptInput] = useState("");
  const [clientRecord, setClientRecord] = useState(null);
  const [adminToken, setAdminToken] = useState("");
  const [adminUser, setAdminUser] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [records, setRecords] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const [appointmentForm, setAppointmentForm] = useState(() => ({
    client_name: "",
    phone: "",
    appointment_date: dateKey(new Date()),
    appointment_time: "",
    notes: "",
  }));
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const setTop = (key, value) => setAnswers((current) => ({ ...current, [key]: value }));
  const setNested = (section, key, value) => setAnswers((current) => ({
    ...current,
    [section]: { ...current[section], [key]: value },
  }));
  const go = (next) => {
    setPage(next);
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const request = async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || "Não foi possível concluir a solicitação.");
    return data;
  };
  const submitForm = async (event) => {
    event.preventDefault();
    if (answers.objective.length === 0) {
      setMessage("Selecione pelo menos um objetivo para o atendimento.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const data = await request(`${RECORDS_API}/records`, { method: "POST", body: JSON.stringify(answers) });
      setReceipt(data.access_code);
      sessionStorage.setItem("fabi_receipt", data.access_code);
      go("success");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };
  const setAppointmentStatus = async (appointment, status) => {
    setBusy(true);
    setMessage("");
    try {
      await request(`${RECORDS_API}/admin/appointments/${appointment.id}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ status }),
      });
      await loadAppointments();
      setMessage(status === "confirmed" ? "Agendamento marcado como confirmado." : "Agendamento voltou para aguardando confirmação.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };
  const lookupByCode = async (code) => {
    setBusy(true);
    setMessage("");
    try {
      const cleanCode = code.trim();
      const record = await request(`${RECORDS_API}/records/access/${encodeURIComponent(cleanCode)}`);
      setReceipt(cleanCode);
      sessionStorage.setItem("fabi_receipt", cleanCode);
      setClientRecord(record);
      go("client-record");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };
  const lookupRecord = async (event) => {
    event.preventDefault();
    await lookupByCode(receiptInput);
  };
  const login = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const data = await request(`${AUTH_API}/auth/login`, {
        method: "POST",
        body: JSON.stringify({ username: adminUser, password: adminPassword }),
      });
      setAdminToken(data.access_token);
      await loadRecords(data.access_token);
      go("admin");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };
  const loadRecords = async (token = adminToken) => {
    const data = await request(`${RECORDS_API}/admin/records`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    setRecords(data.records);
  };
  const loadAppointments = async (token = adminToken, month = calendarMonth) => {
    const range = monthRange(month);
    const params = new URLSearchParams({ from_date: range.from, to_date: range.to });
    const data = await request(`${RECORDS_API}/admin/appointments?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    setAppointments(data.appointments);
  };
  const openCalendar = async () => {
    setBusy(true);
    setMessage("");
    try {
      await loadAppointments();
      go("admin-calendar");
    } catch (error) {
      setMessage(error.message || "Não foi possível carregar o calendário.");
    } finally {
      setBusy(false);
    }
  };
  const changeCalendarMonth = async (amount) => {
    const nextMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + amount, 1);
    const nextSelectedDate = dateKey(nextMonth);
    setCalendarMonth(nextMonth);
    setSelectedDate(nextSelectedDate);
    setAppointmentForm((current) => ({ ...current, appointment_date: nextSelectedDate }));
    setBusy(true);
    setMessage("");
    try {
      await loadAppointments(adminToken, nextMonth);
    } catch (error) {
      setMessage(error.message || "Não foi possível carregar os agendamentos.");
    } finally {
      setBusy(false);
    }
  };
  const selectCalendarDate = (value) => {
    setSelectedDate(value);
    setAppointmentForm((current) => ({ ...current, appointment_date: value }));
  };
  const setAppointmentDate = async (value) => {
    if (!value) return;
    const date = parseDateKey(value);
    const nextMonth = new Date(date.getFullYear(), date.getMonth(), 1);
    setAppointmentForm((current) => ({ ...current, appointment_date: value }));
    setSelectedDate(value);
    if (nextMonth.getMonth() === calendarMonth.getMonth() && nextMonth.getFullYear() === calendarMonth.getFullYear()) return;

    setCalendarMonth(nextMonth);
    setBusy(true);
    setMessage("");
    try {
      await loadAppointments(adminToken, nextMonth);
    } catch (error) {
      setMessage(error.message || "Não foi possível carregar os agendamentos.");
    } finally {
      setBusy(false);
    }
  };
  const submitAppointment = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await request(`${RECORDS_API}/admin/appointments`, {
        method: "POST",
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify(appointmentForm),
      });
      await loadAppointments();
      setSelectedDate(appointmentForm.appointment_date);
      setAppointmentForm((current) => ({
        ...current,
        client_name: "",
        phone: "",
        appointment_time: "",
        notes: "",
      }));
      setMessage("Horário salvo na agenda. A cliente ainda precisa ser avisada e confirmar pelo WhatsApp.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };
  const openAdmin = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await loadRecords();
      go("admin");
    } catch (error) {
      setAdminToken("");
      setMessage(error.message || "Faça login para continuar.");
      go("admin-login");
    } finally {
      setBusy(false);
    }
  };
  const openRecord = async (id) => {
    setBusy(true);
    setMessage("");
    try {
      const record = await request(`${RECORDS_API}/admin/records/${id}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      setSelectedRecord(record);
      go("admin-record");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };
  const saveRecord = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await request(`${RECORDS_API}/admin/records/${selectedRecord.id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify(selectedRecord.data),
      });
      await loadRecords();
      setMessage("Acompanhamento atualizado com segurança.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };
  const logout = () => {
    setAdminToken("");
    setRecords([]);
    go("home");
  };

  const nav = (
    <header className="topbar">
      <button className="brand" onClick={() => go("home")} aria-label="Página inicial">
        <span className="brand-mark"><Sparkles size={18} /></span>
        <span><b>FABI</b><small>DRENAGEM LINFÁTICA</small></span>
      </button>
      <nav>
        <button onClick={() => go("home")}>Início</button>
        <button onClick={() => go("form")}>Ficha de anamnese</button>
        <button onClick={() => go("lookup")}>Consultar ficha</button>
        {adminToken
          ? <button className="nav-admin" onClick={openAdmin}><UsersRound size={15} /> Área da Fabi</button>
          : <button className="nav-admin" onClick={() => go("admin-login")}><LockKeyhole size={15} /> Área da Fabi</button>}
      </nav>
    </header>
  );

  const printRecord = (record, includeAdminSections = false) => (
    <div className="print-sheet">
      <div className="print-brand"><b>FABI</b><span>DRENAGEM LINFÁTICA</span></div>
      <h1>Ficha de Anamnese e Avaliação</h1>
      <p className="print-meta">Preenchida em {new Date(record.created_at).toLocaleDateString("pt-BR")}</p>
      <h3>1. Identificação</h3>
      <p><b>Nome:</b> {record.data.full_name} &nbsp; <b>Nascimento:</b> {record.data.birth_date} &nbsp; <b>Telefone:</b> {record.data.phone}</p>
      <p><b>Profissão:</b> {record.data.profession} &nbsp; <b>Contato de emergência:</b> {record.data.emergency_contact}</p>
      {Number(record.data.age) < 18 && <p><b>Paciente menor de 18 anos — possui autorização médica:</b> {record.data.minor_medical_authorization || "—"}. É obrigatório levar a autorização médica e uma cópia ao atendimento.</p>}
      <h3>2. Objetivo e histórico</h3>
      <p><b>Objetivo:</b> {(record.data.objective || []).join(", ")} {record.data.objective_details}</p>
      <p><b>Regiões/queixa:</b> {record.data.concerns} &nbsp; <b>DLM anterior:</b> {record.data.previous_dlm}</p>
      <p><b>Quando/quantas sessões:</b> {record.data.previous_sessions}</p>
      <h3>3. Histórico de saúde</h3>
      <div className="print-grid">{healthQuestions.map(([key, label]) => <p key={key}><b>{label}</b> {record.data.health?.[key] || "—"}</p>)}</div>
      <p><b>Detalhes de saúde:</b> {record.data.health_details}</p>
      <h3>4. Hábitos e informações complementares</h3>
      <div className="print-grid">{habitQuestions.map(([key, label]) => <p key={key}><b>{label}</b> {record.data.habits?.[key] || "—"}</p>)}</div>
      <p><b>Água/dia:</b> {record.data.water} &nbsp; <b>Pressão arterial:</b> {record.data.blood_pressure}</p>
      <p><b>Observações:</b> {record.data.habit_details}</p>
      {includeAdminSections && <>
        <h3>5. Avaliação, cuidados e observações</h3>
        <p><b>Queixas relatadas:</b> {record.data.reported_complaints || "—"}</p>
        <p><b>Observações/orientações:</b> {record.data.clinical_notes || "—"}</p>
        <h3>6. Controle das sessões</h3>
        <div className="print-grid">{(record.data.sessions || []).map((session, index) => <p key={index}><b>{index + 1}ª sessão:</b> {session.date || "—"} {session.notes}</p>)}</div>
        {record.data.admin_notes && <p><b>Notas internas de acompanhamento:</b> {record.data.admin_notes}</p>}
      </>}
      <h3>7. Declaração e consentimento</h3>
      <p>Declaro que respondi às perguntas com informações verdadeiras e me comprometo a comunicar qualquer mudança no meu estado de saúde, uso de medicamentos, gestação, cirurgia ou sintomas antes de cada sessão. Recebi explicações sobre a proposta, os limites e os possíveis desconfortos da drenagem linfática manual. Compreendo que esta ficha não substitui avaliação médica e não garante resultado específico.</p>
      <p><b>Nome da cliente:</b> {record.data.full_name} &nbsp; <b>Data:</b> ____/____/________</p>
      <p>Assinatura da cliente: ______________________________________________</p>
      <h3>8. Privacidade e uso de imagem</h3>
      <p>As informações desta ficha serão utilizadas somente para organizar e avaliar a segurança do atendimento, com acesso restrito e armazenamento protegido. <b>Autorização de imagem:</b> {record.data.image_consent || "Não informado"}</p>
      <p><b>Nome:</b> {record.data.full_name} &nbsp; <b>Data:</b> ____/____/________</p>
      <p>Assinatura específica para uso de imagem: ______________________________________________</p>
      <p className="safety-note"><b>Lembrete de segurança:</b> Não realizar a sessão e orientar avaliação de saúde diante de suspeita de trombose/embolia, febre ou infecção aguda, falta de ar, dor no peito, inchaço súbito sem causa conhecida ou descompensação cardíaca/renal. Em urgência, buscar atendimento imediato.</p>
      <footer>Fabi Drenagem Linfática · Documento confidencial</footer>
    </div>
  );

  return (
    <div className="app-shell">
      {nav}
      <main>
        {page === "home" && (
          <div className="home-page">
            <section className="hero">
              <div className="hero-copy">
                <span className="eyebrow"><span className="eyebrow-dot" /> CUIDADO QUE COMEÇA COM ESCUTA</span>
                <h1>Seu cuidado,<br /><em>em boas mãos.</em></h1>
                <p>Um atendimento acolhedor e individualizado começa por conhecer você. Preencha sua ficha com tranquilidade — suas informações ficam protegidas.</p>
                <div className="hero-actions">
                  <button className="button primary" onClick={() => go("form")}>Preencher minha ficha <ArrowRight size={17} /></button>
                  <button className="button quiet" onClick={() => go("lookup")}>Já preenchi <ArrowDown size={16} /></button>
                </div>
                <div className="trust-row"><ShieldCheck size={17} /><span>Privacidade e cuidado em cada etapa</span><span className="trust-sep">·</span><span>Leva cerca de 5 minutos</span></div>
              </div>
              <div className="hero-art" aria-label="Ilustração abstrata de bem-estar">
                <div className="art-sun" />
                <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
                <div className="art-leaf leaf-one" /><div className="art-leaf leaf-two" /><div className="art-leaf leaf-three" />
                <div className="art-caption"><Heart size={16} fill="currentColor" /><span>Presença, leveza<br />e bem-estar</span></div>
                <span className="art-spark spark-one">✳</span><span className="art-spark spark-two">✳</span>
              </div>
            </section>
            <section className="steps-section">
              <div className="section-intro"><span className="eyebrow">SIMPLES E SEGURO</span><h2>Um primeiro passo<br />com todo cuidado.</h2></div>
              <div className="steps-grid">
                <article className="step-card"><span className="step-icon"><ClipboardList size={20} /></span><span className="step-index">01</span><h3>Conte sobre você</h3><p>Preencha a ficha de anamnese no seu tempo, com informações importantes para um atendimento seguro.</p></article>
                <article className="step-card"><span className="step-icon"><LockKeyhole size={20} /></span><span className="step-index">02</span><h3>Guarde seu acesso</h3><p>Ao concluir, você recebe um código privado para consultar e imprimir sua ficha quando quiser.</p></article>
                <article className="step-card"><span className="step-icon"><Heart size={20} /></span><span className="step-index">03</span><h3>Acompanhamento próximo</h3><p>A Fabi consulta suas informações para organizar seu atendimento com atenção e responsabilidade.</p></article>
              </div>
            </section>
            <section className="safety-banner"><ShieldCheck size={21} /><p><b>Seu bem-estar vem primeiro.</b> A ficha não substitui avaliação médica. Se você tiver dúvidas ou sintomas, converse com um profissional de saúde antes da sessão.</p></section>
            <section className="bottom-cta"><div><span className="eyebrow">FABI DRENAGEM LINFÁTICA</span><h2>Vamos começar?</h2><p>Suas respostas são confidenciais e usadas para cuidar melhor de você.</p></div><button className="button primary" onClick={() => go("form")}>Começar preenchimento <ArrowRight size={17} /></button></section>
          </div>
        )}

        {page === "form" && (
          <div className="content-page form-page">
            <div className="page-heading"><button className="back-link" onClick={() => go("home")}><ArrowLeft size={15} /> Voltar</button><span className="eyebrow">FICHA CONFIDENCIAL · 5 MIN</span><h1>Anamnese e avaliação</h1><p>Preencha com atenção. Os campos com <i>*</i> são obrigatórios.</p></div>
            <div className="privacy-callout"><ShieldCheck size={19} /><span>Seus dados pessoais e de saúde são protegidos e acessíveis somente para o atendimento.</span></div>
            {message && <div className="error-message" role="alert">{message}</div>}
            <form onSubmit={submitForm}>
              <Section number="01" title="Identificação" description="Seus dados para um atendimento cuidadoso.">
                <div className="field-grid">
                  <Field label="Nome completo" value={answers.full_name} onChange={(v) => setTop("full_name", v)} required />
                  <Field label="Data de preenchimento" type="date" value={answers.form_date} onChange={(v) => setTop("form_date", v)} required />
                  <Field label="Data de nascimento" type="date" value={answers.birth_date} onChange={(v) => setTop("birth_date", v)} required />
                  <Field label="Idade" type="number" value={answers.age} onChange={(v) => setTop("age", v)} required min="1" max="120" />
                  <Field label="Telefone / WhatsApp" type="tel" value={answers.phone} onChange={(v) => setTop("phone", v)} required />
                  <Field label="Profissão" value={answers.profession} onChange={(v) => setTop("profession", v)} required />
                  <Field label="Contato de emergência" value={answers.emergency_contact} onChange={(v) => setTop("emergency_contact", v)} required />
                </div>
                {answers.age !== "" && Number(answers.age) < 18 && <div className="minor-authorization"><b>Paciente menor de 18 anos</b><p>É obrigatório levar a autorização médica e uma cópia no dia do atendimento.</p><YesNo label="A paciente possui autorização médica?" value={answers.minor_medical_authorization} onChange={(v) => setTop("minor_medical_authorization", v)} required /></div>}
              </Section>
              <Section number="02" title="Objetivo e histórico" description="O que você espera do atendimento?">
                <p className="required-group-label">Principal objetivo <i>*</i></p>
                <div className="checkbox-grid">{objectiveChoices.map((choice) => <label className="check-choice" key={choice}><input type="checkbox" checked={answers.objective.includes(choice)} onChange={(e) => setTop("objective", e.target.checked ? [...answers.objective, choice] : answers.objective.filter((x) => x !== choice))} />{choice}</label>)}</div>
                <div className="field-grid"><Field label="Outro objetivo / detalhes" value={answers.objective_details} onChange={(v) => setTop("objective_details", v)} required={answers.objective.includes("Outro")} /><Field label="Regiões de interesse / queixa principal" value={answers.concerns} onChange={(v) => setTop("concerns", v)} required /></div>
                <YesNo label="Já realizou drenagem linfática manual anteriormente?" value={answers.previous_dlm} onChange={(v) => setTop("previous_dlm", v)} required />
                {answers.previous_dlm === "Sim" && <Field label="Quando / quantas sessões?" value={answers.previous_sessions} onChange={(v) => setTop("previous_sessions", v)} required />}
              </Section>
              <Section number="03" title="Histórico de saúde" description="Essas informações ajudam a avaliar os cuidados necessários.">
                <div className="questions-grid">{healthQuestions.map(([key, label]) => <YesNo key={key} label={label} value={answers.health[key]} onChange={(v) => setNested("health", key, v)} required />)}</div>
                <TextArea label="Detalhes (medicamentos, doenças, cirurgia/data, alergias, local dos sintomas etc.)" value={answers.health_details} onChange={(v) => setTop("health_details", v)} />
                <p className="fine-print">Pós-operatório somente após liberação/orientação do profissional responsável e dentro do escopo de atuação. A ficha não substitui avaliação médica.</p>
              </Section>
              <Section number="04" title="Hábitos e informações complementares">
                <div className="questions-grid">{habitQuestions.map(([key, label]) => <YesNo key={key} label={label} value={answers.habits[key]} onChange={(v) => setNested("habits", key, v)} required />)}</div>
                <div className="field-grid"><Field label="Consumo aproximado de água por dia" value={answers.water} onChange={(v) => setTop("water", v)} placeholder="Ex.: 2 litros" required /><Field label="Pressão arterial (se aferida)" value={answers.blood_pressure} onChange={(v) => setTop("blood_pressure", v)} placeholder="Ex.: 12 por 8" /></div>
                <TextArea label="Detalhes / observações sobre hábitos e dispositivos" value={answers.habit_details} onChange={(v) => setTop("habit_details", v)} />
              </Section>
              <Section number="07" title="Declaração e consentimento">
                <div className="consent-text">Declaro que respondi às perguntas com informações verdadeiras e me comprometo a comunicar qualquer mudança no meu estado de saúde, uso de medicamentos, gestação, cirurgia ou sintomas antes de cada sessão. Recebi explicações sobre a proposta, os limites e os possíveis desconfortos da drenagem linfática manual. Pude fazer perguntas e compreendo que posso não iniciar ou interromper o atendimento a qualquer momento. Entendo que esta ficha não substitui avaliação médica e não garante resultado específico. O procedimento poderá ser adiado ou não realizado se forem identificados sinais ou condições que exijam avaliação de saúde.</div>
                <label className="check-choice consent-check"><input type="checkbox" required checked={answers.consent === true} onChange={(e) => setTop("consent", e.target.checked)} />Li e concordo com a declaração acima.</label>
              </Section>
              <Section number="08" title="Privacidade e uso de imagem">
                <p className="consent-text">As informações desta ficha incluem dados pessoais e podem incluir dados sensíveis de saúde. Serão utilizadas somente para organizar e avaliar a segurança do atendimento, com acesso restrito e armazenamento protegido. A recusa à autorização de imagem não interfere no atendimento.</p>
                <fieldset className="image-consent"><legend>Autorização de uso de imagem <span>· opcional</span></legend><label className="check-choice"><input type="radio" name="image" value="Autorizo" checked={answers.image_consent === "Autorizo"} onChange={() => setTop("image_consent", "Autorizo")} />Autorizo o uso de fotos/vídeos para divulgação profissional</label><label className="check-choice"><input type="radio" name="image" value="Não autorizo" checked={answers.image_consent === "Não autorizo"} onChange={() => setTop("image_consent", "Não autorizo")} />Não autorizo</label></fieldset>
              </Section>
              <div className="safety-callout"><ShieldCheck size={20} /><div><b>Lembrete de segurança</b><p>Não realizar a sessão e orientar avaliação de saúde diante de suspeita de trombose/embolia, febre ou infecção aguda, falta de ar, dor no peito, inchaço súbito sem causa conhecida ou descompensação cardíaca/renal. Em urgência, buscar atendimento imediato.</p></div></div>
              <div className="form-submit"><span>Fabi Drenagem Linfática <i>· Documento confidencial</i></span><button className="button primary" disabled={busy}>{busy ? "Enviando..." : "Enviar ficha com segurança"} <ArrowRight size={17} /></button></div>
            </form>
          </div>
        )}

        {page === "success" && (
          <div className="center-page">
            <span className="success-icon"><CheckCircle2 size={32} /></span><span className="eyebrow">FICHA ENVIADA</span><h1>Obrigada por confiar<br />seu cuidado à Fabi.</h1><p>Sua ficha foi registrada com segurança. Guarde seu código de acesso para consultar e imprimir sua cópia depois.</p>
            <div className="receipt-box"><small>SEU CÓDIGO PRIVADO</small><strong>{receipt}</strong><button className="button secondary" onClick={() => navigator.clipboard.writeText(receipt)}><Copy size={16} /> Copiar código</button></div>
            <div className="notice-box"><LockKeyhole size={17} /><span>Este código dá acesso à sua ficha. Não compartilhe com outras pessoas.</span></div>
            <div className="button-row"><button className="button primary" onClick={() => lookupByCode(receipt)}>Ver minha ficha <ArrowRight size={17} /></button><button className="button quiet" onClick={() => go("home")}>Voltar ao início</button></div>
          </div>
        )}

        {page === "lookup" && (
          <div className="center-page lookup-page"><span className="lookup-icon"><Search size={24} /></span><span className="eyebrow">ACESSO PRIVADO</span><h1>Consultar minha ficha</h1><p>Digite o código privado que você recebeu ao concluir o preenchimento.</p>
            <form className="lookup-form" onSubmit={lookupRecord}><label className="field"><span>Código de acesso</span><input value={receiptInput} onChange={(e) => setReceiptInput(e.target.value)} placeholder="Cole aqui seu código" required autoComplete="off" /></label><button className="button primary" disabled={busy}>{busy ? "Consultando..." : "Consultar ficha"} <ArrowRight size={17} /></button></form>
            {message && <div className="error-message" role="alert">{message}</div>}{receipt && <button className="text-button" onClick={() => { setReceiptInput(receipt); }}>Usar o código salvo neste navegador</button>}
            <div className="notice-box"><LockKeyhole size={17} /><span>O código funciona como uma chave: mantenha-o em local seguro.</span></div>
          </div>
        )}

        {page === "client-record" && clientRecord && (
          <div className="content-page record-page"><button className="back-link no-print" onClick={() => go("lookup")}><ArrowLeft size={15} /> Voltar</button><div className="record-toolbar no-print"><span><ShieldCheck size={17} /> Cópia privada da sua ficha</span><button className="button secondary" onClick={() => window.print()}><Printer size={16} /> Imprimir / salvar PDF</button></div><h1 className="no-print">Sua ficha</h1>{printRecord(clientRecord)}</div>
        )}

        {page === "admin-login" && (
          <div className="center-page login-page"><span className="lookup-icon"><LockKeyhole size={24} /></span><span className="eyebrow">ACESSO RESTRITO</span><h1>Olá, Fabi.</h1><p>Entre para acompanhar clientes e fichas de anamnese.</p>{message && <div className="error-message" role="alert">{message}</div>}
            <form className="login-form" onSubmit={login}><Field label="Usuário" value={adminUser} onChange={setAdminUser} required /><label className="field"><span>Senha</span><input type="password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} required autoComplete="current-password" /></label><button className="button primary" disabled={busy}>{busy ? "Entrando..." : "Entrar"} <ArrowRight size={17} /></button></form>
            <div className="notice-box"><ShieldCheck size={17} /><span>Área administrativa protegida. Acesso somente para a responsável pelo atendimento.</span></div>
          </div>
        )}

        {page === "admin" && (
          <div className="content-page admin-page"><div className="admin-heading"><div><span className="eyebrow">ACOMPANHAMENTO</span><h1>Clientes e fichas</h1><p>Consulte fichas e acompanhe a evolução das sessões.</p></div><button className="button quiet" onClick={logout}>Sair</button></div>
            {message && <div className="error-message" role="alert">{message}</div>}
            <div className="admin-tabs"><button className="active" onClick={() => go("admin")}><UsersRound size={16} /> Clientes e fichas</button><button onClick={openCalendar}><CalendarDays size={16} /> Calendário</button></div>
            <div className="admin-stats"><div><UsersRound size={19} /><span><b>{records.length}</b><small>fichas cadastradas</small></span></div><div><ShieldCheck size={19} /><span><b>Protegidas</b><small>dados criptografados</small></span></div></div>
            <div className="records-card"><div className="records-title"><div><h2>Fichas recentes</h2><p>Informações visíveis apenas para você.</p></div><label className="search-field"><Search size={16} /><input placeholder="Buscar cliente" value={query} onChange={(e) => setQuery(e.target.value)} /></label></div>
              {records.filter((item) => item.full_name.toLowerCase().includes(query.toLowerCase())).length === 0
                ? <div className="empty-state"><UserRound size={25} /><b>Nenhuma ficha encontrada</b><span>As fichas enviadas pelas clientes aparecerão aqui.</span></div>
                : <div className="records-list">{records.filter((item) => item.full_name.toLowerCase().includes(query.toLowerCase())).map((item) => <button className="record-item" key={item.id} onClick={() => openRecord(item.id)}><span className="avatar">{item.full_name.split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase()}</span><span className="record-name"><b>{item.full_name}</b><small>{item.phone || "Sem telefone informado"}</small></span><span className="record-date">{new Date(item.created_at).toLocaleDateString("pt-BR")}</span><ChevronDown className="record-chevron" size={17} /></button>)}</div>}
            </div>
            <div className="admin-privacy"><LockKeyhole size={17} /><span>As informações de saúde são confidenciais. Acesse somente quando necessário para o atendimento.</span></div>
          </div>
        )}

        {page === "admin-calendar" && (
          <div className="content-page admin-page calendar-page">
            <div className="admin-heading"><div><span className="eyebrow">AGENDA DE ATENDIMENTOS</span><h1>Calendário</h1><p>Organize os horários das clientes.</p></div><button className="button quiet" onClick={logout}>Sair</button></div>
            <div className="admin-tabs"><button onClick={() => go("admin")}><UsersRound size={16} /> Clientes e fichas</button><button className="active" onClick={openCalendar}><CalendarDays size={16} /> Calendário</button></div>
            {message && <div className={message.startsWith("Horário salvo") ? "success-message" : "error-message"} role="status">{message}</div>}
            <div className="calendar-layout">
              <section className="calendar-panel">
                <div className="calendar-month-heading">
                  <div><h2>{calendarMonth.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</h2><p>Selecione um dia para ver os horários.</p></div>
                  <div className="month-actions"><button aria-label="Mês anterior" onClick={() => changeCalendarMonth(-1)} disabled={busy}><ChevronLeft size={18} /></button><button aria-label="Próximo mês" onClick={() => changeCalendarMonth(1)} disabled={busy}><ChevronRight size={18} /></button></div>
                </div>
                <div className="calendar-grid" role="grid" aria-label="Calendário mensal">
                  {weekDays.map((day) => <span className="calendar-weekday" key={day}>{day}</span>)}
                  {Array.from({ length: 42 }, (_, index) => {
                    const firstWeekday = (new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay() + 6) % 7;
                    const dayNumber = index - firstWeekday + 1;
                    const isInMonth = dayNumber > 0 && dayNumber <= new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
                    if (!isInMonth) return <span className="calendar-day empty" key={`empty-${index}`} />;
                    const value = dateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), dayNumber));
                    const count = appointments.filter((item) => item.appointment_date === value).length;
                    const isToday = value === dateKey(new Date());
                    return <button type="button" role="gridcell" aria-label={`${dayNumber} ${calendarMonth.toLocaleDateString("pt-BR", { month: "long" })}, ${count} agendamentos`} aria-pressed={selectedDate === value} className={`calendar-day${selectedDate === value ? " selected" : ""}${isToday ? " today" : ""}`} key={value} onClick={() => selectCalendarDate(value)}><span>{dayNumber}</span>{count > 0 && <i>{count}</i>}</button>;
                  })}
                </div>
                <div className="day-appointments">
                  <div className="day-appointments-heading"><div><h3>{parseDateKey(selectedDate).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</h3><span>{appointments.filter((item) => item.appointment_date === selectedDate).length} horários</span></div><button className="text-button" onClick={() => setAppointmentForm((current) => ({ ...current, appointment_date: selectedDate }))}><Plus size={14} /> Novo horário</button></div>
                  {appointments.filter((item) => item.appointment_date === selectedDate).length === 0
                    ? <div className="calendar-empty">Nenhum atendimento neste dia.</div>
                    : <div className="appointment-list">{appointments.filter((item) => item.appointment_date === selectedDate).map((appointment) => <article className="appointment-card" key={appointment.id}><span className="appointment-time"><Clock3 size={15} />{appointment.appointment_time}</span><div><b>{appointment.client_name}</b><span>{appointment.phone}</span>{appointment.notes && <small>{appointment.notes}</small>}</div><span className={`appointment-status ${appointment.status === "confirmed" ? "confirmed" : ""}`}>{appointment.status === "confirmed" ? "Confirmada" : "Aguardando confirmação"}</span>{appointment.status === "pending_confirmation" && <button className="appointment-confirm" disabled={busy} onClick={() => setAppointmentStatus(appointment, "confirmed")}><Check size={14} /> Marcar confirmada</button>}</article>)}</div>}
                </div>
              </section>
              <section className="appointment-form-panel">
                <div className="section-heading"><span className="section-number"><Plus size={16} /></span><div><h2>Novo agendamento</h2><p>Informe os dados e escolha um horário livre.</p></div></div>
                <form onSubmit={submitAppointment}>
                  <Field label="Nome da cliente" value={appointmentForm.client_name} onChange={(v) => setAppointmentForm((current) => ({ ...current, client_name: v }))} required />
                  <Field label="Telefone / WhatsApp" type="tel" value={appointmentForm.phone} onChange={(v) => setAppointmentForm((current) => ({ ...current, phone: v }))} required placeholder="(00) 00000-0000" />
                  <Field label="Data" type="date" value={appointmentForm.appointment_date} onChange={setAppointmentDate} required />
                  <Field label="Horário" type="time" value={appointmentForm.appointment_time} onChange={(v) => setAppointmentForm((current) => ({ ...current, appointment_time: v }))} required />
                  <TextArea label="Observações (opcional)" value={appointmentForm.notes} onChange={(v) => setAppointmentForm((current) => ({ ...current, notes: v }))} placeholder="Ex.: duração ou informação útil para o atendimento" />
                  <div className="calendar-notice"><ShieldCheck size={16} /><span>Combine o horário diretamente com a cliente. Depois que ela confirmar, marque o agendamento como confirmado na agenda.</span></div>
                  <button className="button primary calendar-submit" disabled={busy}><CalendarDays size={16} />{busy ? "Salvando..." : "Salvar na agenda"}</button>
                </form>
              </section>
            </div>
          </div>
        )}

        {page === "admin-record" && selectedRecord && (
          <div className="content-page admin-detail"><button className="back-link no-print" onClick={() => go("admin")}><ArrowLeft size={15} /> Voltar para clientes</button><div className="admin-heading"><div><span className="eyebrow">FICHA CONFIDENCIAL</span><h1>{selectedRecord.data.full_name}</h1><p>Cadastrada em {new Date(selectedRecord.created_at).toLocaleDateString("pt-BR")}</p></div><button className="button secondary no-print" onClick={() => window.print()}><Printer size={16} /> Imprimir</button></div>
            <form onSubmit={saveRecord} className="admin-edit no-print">
              <h2>5. Avaliação, cuidados e observações</h2>
              <p>Preenchido pela Fabi após revisar a ficha da cliente.</p>
              <TextArea label="Queixas relatadas" value={selectedRecord.data.reported_complaints} onChange={(v) => setSelectedRecord({ ...selectedRecord, data: { ...selectedRecord.data, reported_complaints: v } })} />
              <TextArea label="Observações relevantes / cuidados / orientações / encaminhamentos" value={selectedRecord.data.clinical_notes} onChange={(v) => setSelectedRecord({ ...selectedRecord, data: { ...selectedRecord.data, clinical_notes: v } })} />
              <h2>6. Controle das sessões</h2>
              <p>Atualize as datas e observações após cada atendimento.</p>
              <div className="session-list">{(selectedRecord.data.sessions || Array.from({ length: 10 }, () => ({ date: "", notes: "" }))).map((session, index) => <div className="session-row" key={index}><b>{index + 1}ª</b><input aria-label={`Data da sessão ${index + 1}`} type="date" value={session.date || ""} onChange={(e) => { const sessions = [...(selectedRecord.data.sessions || Array.from({ length: 10 }, () => ({ date: "", notes: "" })))]; sessions[index] = { ...sessions[index], date: e.target.value }; setSelectedRecord({ ...selectedRecord, data: { ...selectedRecord.data, sessions } }); }} /><input aria-label={`Observação da sessão ${index + 1}`} placeholder="Observação (opcional)" value={session.notes || ""} onChange={(e) => { const sessions = [...(selectedRecord.data.sessions || Array.from({ length: 10 }, () => ({ date: "", notes: "" })))]; sessions[index] = { ...sessions[index], notes: e.target.value }; setSelectedRecord({ ...selectedRecord, data: { ...selectedRecord.data, sessions } }); }} /></div>)}</div>
              <TextArea label="Notas internas de acompanhamento" value={selectedRecord.data.admin_notes} onChange={(v) => setSelectedRecord({ ...selectedRecord, data: { ...selectedRecord.data, admin_notes: v } })} />
              <div className="form-submit"><span>{message}</span><button className="button primary" disabled={busy}>{busy ? "Salvando..." : "Salvar avaliação e sessões"} <Check size={16} /></button></div>
            </form>
            {printRecord(selectedRecord, true)}
          </div>
        )}
      </main>
      <footer className="site-footer no-print"><span>FABI <i>DRENAGEM LINFÁTICA</i></span><span>Atendimento acolhedor, responsável e individualizado</span><button onClick={() => go("admin-login")} aria-label="Área administrativa"><LockKeyhole size={14} /></button></footer>
    </div>
  );
}

export default App;
