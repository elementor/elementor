import * as React from 'react';
import { StructureLockToggle } from '@elementor/editor-canvas';
import { getContainer, selectElement, useSelectedElementSettings } from '@elementor/editor-elements';
import { PanelHeaderTitle } from '@elementor/editor-panels';
import { EllipsisWithTooltip } from '@elementor/editor-ui';
import { ChevronRightIcon } from '@elementor/icons';
import { ButtonBase, Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { findOwnerWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { CompositeWidgetsEicon } from '../panel/composite-widgets-eicon';
import { getUserTitle, getWidgetRootTitle } from '../sync/get-element-titles';

export function WidgetHeader() {
	const { element, elementType } = useSelectedElementSettings();
	const container = element ? getContainer( element.id ) : null;
	const root = container ? findOwnerWidgetRoot( container ) : null;

	if ( ! container || ! root || ! elementType ) {
		return null;
	}

	const rootTitle = getWidgetRootTitle( root.model ) ?? elementType.title;
	const isChildSelected = root.id !== container.id;
	/* translators: %s: Composite widget title. */
	const selectRootLabel = __( 'Select %s', 'elementor' ).replace( '%s', rootTitle );

	return (
		<Stack direction="row" alignItems="center" gap={ 1 } minWidth={ 0 } flexGrow={ 1 }>
			<Stack sx={ { color: 'text.tertiary', flexShrink: 0 } }>
				<CompositeWidgetsEicon />
			</Stack>
			{ isChildSelected ? (
				<Stack direction="row" alignItems="center" gap={ 0.5 } minWidth={ 0 }>
					<ButtonBase
						onClick={ () => selectElement( root.id ) }
						aria-label={ selectRootLabel }
						sx={ { minWidth: 0, flexShrink: 1 } }
					>
						<EllipsisWithTooltip
							title={ rootTitle }
							as={ PanelHeaderTitle }
							component="span"
							sx={ { color: 'text.secondary', fontWeight: 'normal' } }
						/>
					</ButtonBase>
					<ChevronRightIcon fontSize="tiny" sx={ { color: 'text.tertiary', flexShrink: 0 } } />
					<EllipsisWithTooltip
						title={ getUserTitle( container.model ) ?? elementType.title }
						as={ PanelHeaderTitle }
					/>
				</Stack>
			) : (
				<EllipsisWithTooltip title={ rootTitle } as={ PanelHeaderTitle } />
			) }
			<Stack sx={ { marginInlineStart: 'auto', flexShrink: 0 } }>
				<StructureLockToggle elementId={ root.id } source="header" />
			</Stack>
		</Stack>
	);
}
