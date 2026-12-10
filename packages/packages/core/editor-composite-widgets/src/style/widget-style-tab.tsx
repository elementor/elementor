import * as React from 'react';
import { StyleTab, useElement, useStateByElement } from '@elementor/editor-editing-panel';
import { CollapseIcon } from '@elementor/editor-ui';
import { Box, Button } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useWidgetDefinition } from '../general/use-widget-definition';
import { getStyleSections } from '../widget-styles/style-sections';
import { useVisibleStyleSections } from './use-visible-style-sections';
import { WidgetStyleSections } from './widget-style-sections';

export function WidgetStyleTab() {
	const { element } = useElement();
	const definition = useWidgetDefinition( element.id );
	const [ isContainerOpen, setIsContainerOpen ] = useStateByElement( 'widget-edit-container', false );
	const { sections, presetsState, quickEditTargets } = useVisibleStyleSections(
		element.id,
		getStyleSections( definition )
	);

	if ( ! sections.length ) {
		return <StyleTab />;
	}

	return (
		<>
			<WidgetStyleSections
				key={ element.id }
				rootId={ element.id }
				sections={ sections }
				presetsState={ presetsState }
				quickEditTargets={ quickEditTargets }
			/>
			<Box sx={ { px: 2, py: 1.5 } }>
				<Button
					fullWidth
					size="small"
					color="secondary"
					variant="outlined"
					aria-expanded={ isContainerOpen }
					endIcon={ <CollapseIcon open={ isContainerOpen } fontSize="tiny" /> }
					onClick={ () => setIsContainerOpen( ! isContainerOpen ) }
				>
					{ __( 'Edit container', 'elementor' ) }
				</Button>
			</Box>
			{ isContainerOpen && <StyleTab /> }
		</>
	);
}
