import * as React from 'react';
import { Portal } from '@elementor/ui';

import { useElementsPanelNoticeContainer } from '../hooks/use-elements-panel-notice-container';

type Props = { component: React.ComponentType };

export function NoticePortal( { component: Component }: Props ) {
	const container = useElementsPanelNoticeContainer();

	return container ? (
		<Portal container={ container }>
			<Component />
		</Portal>
	) : null;
}
