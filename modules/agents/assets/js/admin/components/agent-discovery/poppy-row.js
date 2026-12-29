import { InfoCircleIcon } from '@elementor/icons';
import Alert from '@elementor/ui/Alert';
import Button from '@elementor/ui/Button';
import Chip from '@elementor/ui/Chip';
import Link from '@elementor/ui/Link';
import Stack from '@elementor/ui/Stack';
import Tooltip from '@elementor/ui/Tooltip';
import Typography from '@elementor/ui/Typography';
import { __ } from '@wordpress/i18n';
import PropTypes from 'prop-types';

import {
	POPPY_STATE_ERROR,
	POPPY_STATE_LIVE,
	POPPY_STATE_NOT_APPLICABLE,
	POPPY_STATE_UNKNOWN,
} from '../../constants';
import { DisabledReasonSwitch } from '../disabled-reason-switch';
import { wpAdminSwitchSx } from '../wp-admin-sx';
import { PoppyPreviewDrawer } from './poppy-preview-drawer';

const ALERT_SEVERITY_BY_STATE = {
	[ POPPY_STATE_ERROR ]: 'error',
	[ POPPY_STATE_UNKNOWN ]: 'warning',
	[ POPPY_STATE_NOT_APPLICABLE ]: 'info',
};

const RETRYABLE_STATES = [ POPPY_STATE_ERROR, POPPY_STATE_UNKNOWN ];

export const PoppyRow = ( { poppy } ) => {
	const { fileUrl, isChecking, isEnabled, isPreviewOpen, isSaving, openPreview, refreshStatus, saveError, status, toggleEnabled } = poppy;
	const isNotApplicable = POPPY_STATE_NOT_APPLICABLE === status.state;
	const isLive = isEnabled && ! isChecking && POPPY_STATE_LIVE === status.state;
	const severity = ALERT_SEVERITY_BY_STATE[ status.state ];
	const canRetry = isEnabled && RETRYABLE_STATES.includes( status.state );
	const label = __( 'Personal agent access (Poppy)', 'elementor' );

	return (
		<Stack spacing={ 1.5 }>
			<Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={ 2 }>
				<Stack alignItems="flex-start" gap={ 0.5 }>
					<Stack direction="row" alignItems="center" spacing={ 0.5 }>
						<Typography variant="subtitle1">{ label }</Typography>
						<Tooltip
							title={ __( 'Poppy (Personal Agent Protocol) is a new open standard from Meta and Sierra. It lets a customer’s AI assistant say who it is and work with your site within limits. This file is the first step. Customer sign-in for assistants isn’t included yet.', 'elementor' ) }
						>
							<InfoCircleIcon fontSize="small" color="action" />
						</Tooltip>
					</Stack>
					<Chip size="tiny" shape="rounded" variant="outlined" label={ __( 'New standard', 'elementor' ) } />
				</Stack>
				<DisabledReasonSwitch
					size="small"
					sx={ wpAdminSwitchSx }
					checked={ isEnabled && ! isNotApplicable }
					disabled={ isNotApplicable || isSaving }
					onChange={ toggleEnabled }
					inputProps={ { 'aria-label': label } }
				/>
			</Stack>
			<Typography variant="body2" color="text.secondary">
				{ __( 'Publish a small public file that helps people’s AI assistants find your site and know how to use it. Assistants only see what any visitor can see.', 'elementor' ) }
			</Typography>
			{ severity && status.message && (
				<Alert severity={ severity }>{ status.message }</Alert>
			) }
			{ saveError && <Alert severity="error">{ saveError }</Alert> }
			{ ! isNotApplicable && (
				<Stack direction="row" alignItems="center" flexWrap="wrap" gap={ 2 }>
					{ isEnabled && isChecking && (
						<Typography variant="body2" color="text.secondary">
							{ __( 'Checking…', 'elementor' ) }
						</Typography>
					) }
					{ isLive && (
						<Typography variant="body2" color="success.main">
							{ __( 'Live at /.well-known/poppy.json.', 'elementor' ) }
						</Typography>
					) }
					{ isEnabled && (
						<Link href={ fileUrl } target="_blank" rel="noopener noreferrer" variant="body2">
							{ __( 'View file', 'elementor' ) }
						</Link>
					) }
					<Button size="small" color="secondary" variant="outlined" onClick={ openPreview }>
						{ __( 'Preview', 'elementor' ) }
					</Button>
					{ canRetry && (
						<Button size="small" color="secondary" variant="text" disabled={ isChecking } onClick={ refreshStatus }>
							{ __( 'Retry check', 'elementor' ) }
						</Button>
					) }
				</Stack>
			) }
			{ isPreviewOpen && <PoppyPreviewDrawer poppy={ poppy } /> }
		</Stack>
	);
};

PoppyRow.propTypes = {
	poppy: PropTypes.shape( {
		fileUrl: PropTypes.string.isRequired,
		isChecking: PropTypes.bool.isRequired,
		isEnabled: PropTypes.bool.isRequired,
		isPreviewOpen: PropTypes.bool.isRequired,
		isSaving: PropTypes.bool.isRequired,
		openPreview: PropTypes.func.isRequired,
		refreshStatus: PropTypes.func.isRequired,
		saveError: PropTypes.string.isRequired,
		status: PropTypes.shape( {
			state: PropTypes.string.isRequired,
			reason: PropTypes.string,
			message: PropTypes.string,
		} ).isRequired,
		toggleEnabled: PropTypes.func.isRequired,
	} ).isRequired,
};
