import React from 'react'
import { BarChart3, Boxes, Package, Receipt } from 'lucide-react'

export default function AuthBusinessGraphics() {
  return (
    <div className="auth-business-graphics" aria-hidden="true">
      <span className="auth-graphic-orbit" />
      <span className="auth-graphic-particle auth-graphic-particle-one" />
      <span className="auth-graphic-particle auth-graphic-particle-two" />
      <span className="auth-graphic-icon auth-graphic-icon-boxes"><Boxes /></span>
      <span className="auth-graphic-icon auth-graphic-icon-chart"><BarChart3 /></span>
      <span className="auth-graphic-icon auth-graphic-icon-package"><Package /></span>
      <span className="auth-graphic-icon auth-graphic-icon-receipt"><Receipt /></span>
    </div>
  )
}
