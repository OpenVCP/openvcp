import { Layout, Card, Form, Input, Button, message } from 'antd'
import { LockOutlined, UserOutlined } from '@ant-design/icons'
import { useAuthStore } from '../store/authStore'
import { useState } from 'react'
import '../theme/auth.css'

const { Content } = Layout

export function AuthLayout() {
  const { login } = useAuthStore()
  const [loading, setLoading] = useState(false)

  const onFinish = async (values: { email: string; password: string }) => {
    setLoading(true)
    try {
      await login(values.email, values.password)
      message.success('Login successful')
    } catch (error: any) {
      message.error(error.response?.data?.detail || error.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--ovcp-gray-100)' }}>
      <Content style={{ maxWidth: 400, width: '100%', padding: 24 }}>
        <Card style={{ boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--ovcp-primary)', marginBottom: 8 }}>OpenVCP</div>
            <div style={{ color: 'var(--ovcp-gray-600)' }}>Sign in to your account</div>
          </div>
          <Form onFinish={onFinish} layout="vertical">
            <Form.Item name="email" label="Email" rules={[{ required: true, message: 'Please input your email' }, { type: 'email', message: 'Invalid email format' }]}>
              <Input prefix={<UserOutlined />} placeholder="Enter your email" autoComplete="email" />
            </Form.Item>
            <Form.Item name="password" label="Password" rules={[{ required: true, message: 'Please input your password' }]}>
              <Input.Password prefix={<LockOutlined />} placeholder="Enter your password" autoComplete="current-password" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" block size="large" loading={loading} className="login-button">
                Sign In
              </Button>
            </Form.Item>
          </Form>
          <div className="login-footer">
            Demo: admin@openvcp.local / admin
          </div>
        </Card>
      </Content>
    </Layout>
  )
}