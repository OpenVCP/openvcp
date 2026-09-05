import { Form, Input, Button, message } from 'antd'
import { LockOutlined, UserOutlined } from '@ant-design/icons'
import { useAuthStore } from '../store/authStore'
import { useState } from 'react'
import './Login.css'

export function Login() {
  const { login } = useAuthStore()
  const [loading, setLoading] = useState(false)

  const onFinish = async (values: { username: string; password: string }) => {
    setLoading(true)
    try {
      await login(values.username, values.password)
      message.success('Login successful')
    } catch (error: any) {
      message.error(error.response?.data?.detail || error.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-box">
        <div className="login-brand">
          <img src="/logo_openvcp.png" alt="OpenVCP" className="login-brand-logo" />
          <span className="login-brand-name">OpenVCP</span>
        </div>

        <Form onFinish={onFinish} layout="vertical" className="login-form" requiredMark={false}>
          <Form.Item name="username" label="Username" rules={[{ required: true, message: 'Please input your username' }]}>
            <Input prefix={<UserOutlined />} placeholder="Username" autoComplete="username" size="large" />
          </Form.Item>
          <Form.Item name="password" label="Password" rules={[{ required: true, message: 'Please input your password' }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="Password" autoComplete="current-password" size="large" />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, textAlign: 'center' }}>
            <Button type="primary" htmlType="submit" size="middle" loading={loading} className="login-button">
              LOG IN
            </Button>
          </Form.Item>
        </Form>
      </div>
    </div>
  )
}