import React from 'react';

// Small native HTML equivalents for the legacy pages that imported MUI
// components without MUI being part of this app's dependencies.
export function Card({ children, className = '' }) {
  return <section className={`card ${className}`.trim()}>{children}</section>;
}

export function CardContent({ children }) {
  return <div>{children}</div>;
}

export function CardTitle({ children }) {
  return <h3 className="section-header">{children}</h3>;
}

export function CardHeader({ title }) {
  return <h3 className="section-header">{title}</h3>;
}

export function Button({ children, className = '', ...props }) {
  return <button className={`btn primary ${className}`.trim()} {...props}>{children}</button>;
}

export function InputLabel({ children, ...props }) {
  return <label {...props}>{children}</label>;
}

export function Input(props) {
  return <input className="form-input" {...props} />;
}

export function Select({ children, ...props }) {
  return <select className="form-input" {...props}>{children}</select>;
}

export function MenuItem({ children, ...props }) {
  return <option {...props}>{children}</option>;
}

export function CssBaseline() {
  return null;
}
