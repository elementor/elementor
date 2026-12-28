import * as React from 'react';
import { useRef, useState } from 'react';
import { type AngiePrompt, isAngieAvailable, isAngieSidebarOpen, sendPromptToAngie } from '@elementor/editor-mcp';
import { trackEvent } from '@elementor/events';
import { AIIcon, ComponentsIcon } from '@elementor/icons';
import { Divider, Link, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useComponentsPermissions } from '../../../hooks/use-components-permissions';
import { AngieIntroPopover, useAngieIntro } from '../angie-intro';

const LEARN_MORE_URL = 'http://go.elementor.com/components-guide-article';
// The user sees only `prompt`. `agentContext` is sent hidden with the message.
const GENERATE_COMPONENT_PROMPT: AngiePrompt = {
	prompt: 'Create a new component.\n\nI want to: ',
	agentContext: {
		entryPoint: 'atomic-components-empty-state',
		editor: 'atomic',
		instructions:
			'The user has no components yet and clicked Create component in the Components panel. Build the component they describe in the Atomic editor and save it as a reusable component. Then tell the user it is in the Components panel.',
	},
};
const ANGIE_COMPONENTS_TAB_ENTRY = 'components_tab' as const;
const ANGIE_CTA_CLICKED_EVENT = 'angie_cta_clicked' as const;

// Injected dynamically because global CSS would break the Widgets tab (shared panel elements).
const SUBTITLE_OVERRIDE_SX = {
	fontSize: '0.875rem !important',
	fontWeight: '500 !important',
};

export const ProEmptyState = () => {
	const { canCreate } = useComponentsPermissions();
	const { shouldShowIntro, suppressIntro } = useAngieIntro();
	const [ isIntroOpen, setIsIntroOpen ] = useState( false );
	const linkRef = useRef< HTMLButtonElement | null >( null );

	const handleGenerateClick = () => {
		const hasAngieInstalled = isAngieAvailable();

		trackEvent( {
			eventName: ANGIE_CTA_CLICKED_EVENT,
			entry_point: ANGIE_COMPONENTS_TAB_ENTRY,
			has_angie_installed: hasAngieInstalled,
		} );

		if ( isAngieSidebarOpen() ) {
			sendPromptToAngie( GENERATE_COMPONENT_PROMPT );
			return;
		}

		if ( shouldShowIntro ) {
			setIsIntroOpen( true );
			return;
		}

		sendPromptToAngie( GENERATE_COMPONENT_PROMPT );
	};

	const handleIntroConfirm = () => {
		suppressIntro();
		setIsIntroOpen( false );
		sendPromptToAngie( GENERATE_COMPONENT_PROMPT );
	};

	const handleIntroClose = () => {
		setIsIntroOpen( false );
	};

	const isMac = navigator.platform.toUpperCase().indexOf( 'MAC' ) >= 0;
	const shortcutKey = isMac ? 'Cmd' : 'Ctrl';

	return (
		<Stack
			alignItems="center"
			justifyContent="start"
			height="100%"
			sx={ { px: 2, py: 4 } }
			gap={ 1 }
			overflow="hidden"
		>
			<Stack alignItems="center" gap={ 1.75 }>
				<ComponentsIcon fontSize="large" sx={ { color: 'text.secondary' } } />

				<Stack alignItems="center" gap={ 1.75 }>
					<Typography align="center" variant="subtitle2" color="text.secondary" sx={ SUBTITLE_OVERRIDE_SX }>
						{ __( 'Create your first component', 'elementor' ) }
					</Typography>

					<Typography align="center" variant="caption" color="text.tertiary">
						{ canCreate
							? `${ __( 'To create, press', 'elementor' ) } ${ shortcutKey }+ Shift + K ${ __(
									'on div-block or flexbox.',
									'elementor'
							  ) }`
							: __(
									'With your current role, you cannot create components. Contact an administrator to create one.',
									'elementor'
							  ) }
					</Typography>
				</Stack>
			</Stack>

			{ canCreate && isAngieAvailable() && (
				<Stack alignItems="center" gap={ 1 } width="100%">
					<Typography variant="subtitle2" color="text.primary" sx={ { py: 0.5, fontWeight: 500 } }>
						{ __( 'Or', 'elementor' ) }
					</Typography>

					<Stack alignItems="center" gap={ 1 }>
						<Typography align="center" variant="caption" color="text.tertiary">
							{ __( 'Create a custom component with AI', 'elementor' ) }
						</Typography>

						<Link
							ref={ linkRef }
							component="button"
							variant="caption"
							onClick={ handleGenerateClick }
							sx={ {
								display: 'flex',
								alignItems: 'center',
								padding: 0.5,
								gap: 0.5,
								color: '#c00bb9',
								textDecoration: 'none',
								'&:hover': { textDecoration: 'underline' },
							} }
						>
							<AIIcon sx={ { fontSize: 16 } } />
							{ __( 'Create component', 'elementor' ) }
						</Link>

						<AngieIntroPopover
							open={ isIntroOpen }
							onClose={ handleIntroClose }
							onConfirm={ handleIntroConfirm }
							anchorRef={ linkRef }
						/>
					</Stack>
				</Stack>
			) }

			<Stack alignItems="center" gap={ 0.5 } sx={ { mt: 'auto', width: '100%' } }>
				<Divider sx={ { width: '100%', mb: 2 } } />
				<Typography align="center" variant="caption" color="text.tertiary">
					{ __( 'Components are reusable elements that sync across your site.', 'elementor' ) }
				</Typography>
				<Link
					href={ LEARN_MORE_URL }
					target="_blank"
					rel="noopener noreferrer"
					variant="caption"
					color="info.main"
				>
					{ __( 'Learn more', 'elementor' ) }
				</Link>
			</Stack>
		</Stack>
	);
};
