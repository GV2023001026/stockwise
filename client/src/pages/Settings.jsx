import { useState } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import Input from '../components/ui/Input.jsx';
import Button from '../components/ui/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../services/api.js';
import * as authService from '../services/authService.js';
import { formatDate } from '../utils/format.js';

export default function Settings() {
  const { user } = useAuth();
  const toast = useToast();

  const [values, setValues] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const found = {};
    if (!values.currentPassword) found.currentPassword = 'Current password is required';
    if (values.newPassword.length < 6) found.newPassword = 'New password must be at least 6 characters';
    if (values.confirm !== values.newPassword) found.confirm = 'Passwords do not match';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      await authService.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success('Password updated');
      setValues({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader title="Settings" description="Manage your account" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-slate-900">Profile</h2>
          <div className="mt-4 flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-xl font-semibold text-indigo-700">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="font-medium text-slate-900">{user.name}</p>
              <p className="text-sm text-slate-500">{user.email}</p>
            </div>
          </div>
          <dl className="mt-5 divide-y divide-slate-100 text-sm">
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Member since</dt>
              <dd className="font-medium text-slate-900">{formatDate(user.createdAt)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Currency</dt>
              <dd className="font-medium text-slate-900">Indian Rupee (₹)</dd>
            </div>
          </dl>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-semibold text-slate-900">Change password</h2>
          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                {formError}
              </div>
            )}
            <Input label="Current password" type="password" autoComplete="current-password" value={values.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} />
            <Input label="New password" type="password" autoComplete="new-password" value={values.newPassword} onChange={set('newPassword')} error={errors.newPassword} hint="At least 6 characters" />
            <Input label="Confirm new password" type="password" autoComplete="new-password" value={values.confirm} onChange={set('confirm')} error={errors.confirm} />
            <Button type="submit" loading={submitting}>
              Update password
            </Button>
          </form>
        </div>
      </div>
    </>
  );
}
