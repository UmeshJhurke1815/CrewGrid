import AppShell from '../../components/layout/AppShell.jsx'
import { podLeadNavigation } from './podLeadNavigation.js'
export default function PodLeadLayout({ title, children }) { return <AppShell eyebrow="Pod Lead" title={title} navigation={podLeadNavigation}>{children}</AppShell> }
