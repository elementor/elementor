import Alert from '@elementor/ui/Alert';
import Box from '@elementor/ui/Box';
import Button from '@elementor/ui/Button';
import Stack from '@elementor/ui/Stack';
import Typography from '@elementor/ui/Typography';
import { __, _n, sprintf } from '@wordpress/i18n';
import PropTypes from 'prop-types';
import { useId, useState } from 'react';

import { sectionHeadingSx } from '../scanner-constants';
import { NEW_STANDARD_STATE_NOT_APPLICABLE, POPPY_DISCOVERY_CHECK_ID } from '../scanner-new-standards';
import { FixRow } from './fix-row';
import { TableCard } from './fix-table';
import { NewStandardActions, NewStandardBadge } from './new-standard-actions';

const SECTION_GAP = '20px';

const NewStandardRows = ( { checks, flow, agentAccessUrl, seoPluginSearchUrl } ) => (
	<TableCard>
		{ checks.map( ( check, index ) => (
			<FixRow
				key={ check.id }
				check={ check }
				isOpen={ !! flow.openIds[ check.id ] }
				isLast={ index === checks.length - 1 }
				badge={ <NewStandardBadge state={ check.state } isAwaitingRescan={ POPPY_DISCOVERY_CHECK_ID === check.id && !! flow.isPoppyAwaitingRescan } /> }
				actions={ <NewStandardActions check={ check } flow={ flow } agentAccessUrl={ agentAccessUrl } /> }
				preferenceValue=""
				agentAccessUrl={ agentAccessUrl }
				seoPluginSearchUrl={ seoPluginSearchUrl }
				onToggle={ flow.toggleRow }
				onOpen={ flow.openRow }
				onCopyPrompt={ flow.openHowToFix }
				onFixWithAngie={ flow.fixWithAngie }
				onSetEnabled={ flow.setCheckEnabled }
				onUndo={ flow.undoFix }
				onRescan={ flow.startScan }
				onPreferenceChange={ flow.setPreference }
				onSavePreference={ flow.savePreference }
			/>
		) ) }
	</TableCard>
);

NewStandardRows.propTypes = {
	checks: PropTypes.arrayOf( PropTypes.object ).isRequired,
	flow: PropTypes.object.isRequired,
	agentAccessUrl: PropTypes.string.isRequired,
	seoPluginSearchUrl: PropTypes.string.isRequired,
};

export const NewStandardsSection = ( { checks, flow, agentAccessUrl, seoPluginSearchUrl } ) => {
	const [ isNotApplicableOpen, setIsNotApplicableOpen ] = useState( false );
	const notApplicableId = useId();

	if ( ! checks.length ) {
		return null;
	}

	const applicableChecks = checks.filter( ( check ) => NEW_STANDARD_STATE_NOT_APPLICABLE !== check.state );
	const notApplicableChecks = checks.filter( ( check ) => NEW_STANDARD_STATE_NOT_APPLICABLE === check.state );
	const rowProps = { flow, agentAccessUrl, seoPluginSearchUrl };

	return (
		<Stack gap={ SECTION_GAP }>
			<Stack spacing={ 0.5 }>
				<Typography component="h3" color="text.primary" sx={ sectionHeadingSx }>
					{ __( 'New standards, not scored', 'elementor' ) }
				</Typography>
				<Typography variant="body2" color="text.primary">
					{ __( 'New standard. Shown for your information, it doesn’t change your score yet.', 'elementor' ) }
				</Typography>
			</Stack>
			{ flow.poppyFixError && <Alert severity="error">{ flow.poppyFixError }</Alert> }
			{ flow.poppyFixMessage && <Alert severity="warning">{ flow.poppyFixMessage }</Alert> }
			{ applicableChecks.length > 0 && <NewStandardRows checks={ applicableChecks } { ...rowProps } /> }
			{ notApplicableChecks.length > 0 && (
				<Stack gap={ 1 }>
					<Box>
						<Button
							variant="text"
							color="secondary"
							size="small"
							aria-expanded={ isNotApplicableOpen }
							aria-controls={ notApplicableId }
							onClick={ () => setIsNotApplicableOpen( ( current ) => ! current ) }
						>
							{ sprintf(
								/* Translators: %d: Number of new standard checks that don't apply to this site. */
								_n( '%d not applicable', '%d not applicable', notApplicableChecks.length, 'elementor' ),
								notApplicableChecks.length,
							) }
						</Button>
					</Box>
					<Box id={ notApplicableId }>
						{ isNotApplicableOpen && <NewStandardRows checks={ notApplicableChecks } { ...rowProps } /> }
					</Box>
				</Stack>
			) }
		</Stack>
	);
};

NewStandardsSection.propTypes = {
	checks: PropTypes.arrayOf( PropTypes.object ).isRequired,
	flow: PropTypes.object.isRequired,
	agentAccessUrl: PropTypes.string.isRequired,
	seoPluginSearchUrl: PropTypes.string.isRequired,
};
