import { useState } from 'react'
import { Card, Form, Input, Button, Divider, message, Alert, Space } from 'antd'
import { KeyOutlined } from '@ant-design/icons'
import { useMutation } from '@tanstack/react-query'
import { api } from '../services/api'
import { useAuthStore } from '../store/authStore'
import { PageHeader } from '../components/PageHeader'

export function Settings() {
  const { user } = useAuthStore()
  const [passwordForm] = Form.useForm()
  const [pwdOpen, setPwdOpen] = useState(false)

  const changePassword = useMutation({
    mutationFn: (values: { currentPassword: string; newPassword: string }) =>
      api.post('/auth/change-password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      }),
    onSuccess: () => {
      message.success('Password updated')
      passwordForm.resetFields()
      setPwdOpen(false)
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Password change failed'),
  })

  return (
    <div>
      <PageHeader title="Settings" subtitle="Your profile and preferences" />
      <Card style={{ maxWidth: 600 }}>
        <Form layout="vertical">
          <Form.Item label="Display Name">
            <Input value={user?.displayName || ''} disabled />
          </Form.Item>
          <Form.Item label="Username">
            <Input value={user?.username || ''} disabled />
          </Form.Item>
          <Form.Item label="Email">
            <Input value={user?.email || ''} disabled />
          </Form.Item>
          <Form.Item label="Roles">
            <Input value={user?.roles?.join(', ') || ''} disabled />
          </Form.Item>
        </Form>
      </Card>

      <Divider />

      <Card title="Security" style={{ maxWidth: 600 }}>
        {!pwdOpen ? (
          <Button type="primary" size="small" icon={<KeyOutlined />} onClick={() => setPwdOpen(true)}>
            Change Password
          </Button>
        ) : (
          <Form
            form={passwordForm}
            layout="vertical"
            onFinish={(values) => changePassword.mutate(values)}
          >
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message="Updating the password keeps your current session active."
            />
            <Form.Item
              name="currentPassword"
              label="Current Password"
              rules={[{ required: true, message: 'Enter your current password' }]}
            >
              <Input.Password placeholder="Current password" />
            </Form.Item>
            <Form.Item
              name="newPassword"
              label="New Password"
              rules={[
                { required: true, message: 'Enter a new password' },
                { min: 8, message: 'At least 8 characters' },
              ]}
            >
              <Input.Password placeholder="New password" />
            </Form.Item>
            <Form.Item
              name="confirmPassword"
              label="Confirm New Password"
              dependencies={['newPassword']}
              rules={[
                { required: true, message: 'Confirm the new password' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('newPassword') === value) return Promise.resolve()
                    return Promise.reject(new Error('Passwords do not match'))
                  },
                }),
              ]}
            >
              <Input.Password placeholder="Repeat new password" />
            </Form.Item>
            <Space>
              <Button type="primary" size="small" htmlType="submit" loading={changePassword.isPending}>
                Update Password
              </Button>
              <Button size="small" onClick={() => setPwdOpen(false)}>
                Cancel
              </Button>
            </Space>
          </Form>
        )}
      </Card>
    </div>
  )
}