import { Card, Form, Input, Button, Divider, message } from 'antd'
import { KeyOutlined } from '@ant-design/icons'
import { useAuthStore } from '../store/authStore'
import { PageHeader } from '../components/PageHeader'

export function Settings() {
  const { user } = useAuthStore()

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
          <Divider />
          <Button type="primary" size="small" icon={<KeyOutlined />} onClick={() => message.info('Password change not implemented (NOT_IMPLEMENTED)')}>
            Change Password
          </Button>
        </Form>
      </Card>
    </div>
  )
}
