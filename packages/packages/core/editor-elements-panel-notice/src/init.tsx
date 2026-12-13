import * as React from 'react';
import { injectIntoTop } from '@elementor/editor';
import { __privateListenTo as listenTo, v1ReadyEvent } from '@elementor/editor-v1-adapters';

import { NoticePortal } from './components/notice-portal';
import { createNoticeView } from './utils/create-notice-view';
import { ensureLegacyElementsPanelNoticeAreaClass } from './utils/ensure-legacy-notice-area-class';

const DEFAULT_NOTICE_ID = 'editor-elements-panel-notice';

export function register( Component: React.ComponentType, id: string = DEFAULT_NOTICE_ID ) {
	injectIntoTop( {
		id,
		component: () => <NoticePortal component={ Component } />,
	} );

	listenTo( v1ReadyEvent(), () => {
		ensureLegacyElementsPanelNoticeAreaClass();

		window.elementor?.hooks?.addFilter(
			'panel/elements/regionViews',
			( regionViews, { notice }: Record< string, unknown > ) => {
				regionViews.notice = {
					region: notice,
					view: createNoticeView(),
				};

				return regionViews;
			}
		);
	} );
}
