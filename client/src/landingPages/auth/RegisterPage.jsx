import { useSearchParams } from 'react-router-dom';
import RegisterForm from './components/RegisterForm.jsx';

export default function RegisterPage() {
  const trial = useSearchParams()[0].get('plan') === 'trial';
  return (
    <>
      <h1 className="text-2xl font-semibold text-slate-900">{trial ? 'Start your free trial' : 'Create your account'}</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Buy genuine parts, or run your whole shop on MotorDesk.</p>
      <RegisterForm />
    </>
  );
}