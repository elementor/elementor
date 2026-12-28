import * as React from 'react';
import { useId } from 'react';
import { LinkedElementsProvider, StyleTab, useElement } from '@elementor/editor-editing-panel';
import { FormLabel, Stack, Switch } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { setApplyToAll } from './set-apply-to-all';
import { useApplyToAll } from './use-apply-to-all';

export function RepeatedPartStyleTab() {
	const { element } = useElement();
	const applyToAll = useApplyToAll( element.id );
	const switchId = useId();

	if ( ! applyToAll ) {
		return <StyleTab />;
	}

	const { rootId, isOn, linkedElementIds } = applyToAll;

	return (
		<>
			<Stack direction="row" alignItems="center" justifyContent="space-between" sx={ { px: 2, pt: 1.5 } }>
				<FormLabel htmlFor={ switchId } size="small">
					{ __( 'Apply to all', 'elementor' ) }
				</FormLabel>
				<Switch
					id={ switchId }
					size="small"
					checked={ isOn }
					onChange={ ( event: React.ChangeEvent< HTMLInputElement > ) =>
						setApplyToAll( { rootId, elementId: element.id, isOn: event.target.checked } )
					}
				/>
			</Stack>
			<LinkedElementsProvider elementIds={ linkedElementIds }>
				<StyleTab />
			</LinkedElementsProvider>
		</>
	);
}
