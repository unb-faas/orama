import * as Yup from 'yup';
import { useState, useEffect } from 'react';
import { Icon } from '@iconify/react';
import { useFormik, Form, FormikProvider } from 'formik';
import arrowBackOutline from '@iconify/icons-eva/arrow-back-outline';
import plusFill from '@iconify/icons-eva/plus-fill';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import checkmarkFill from '@iconify/icons-eva/checkmark-fill';
import { useNavigate, useParams, Link as RouterLink } from 'react-router-dom';

// material
import {
  Stack,
  TextField,
  Container,
  Typography,
  Card,
  CardContent,
  MenuItem,
  Button,
  Box,
  Divider,
  IconButton,
  Tooltip
} from '@mui/material';
import { LoadingButton } from '@mui/lab';
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import { api } from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';

// ----------------------------------------------------------------------

const ProviderForm = (props) => {
  const navigate = useNavigate();
  const { id } = useParams();
  const operation = id ? 'Update' : 'Create';

  const [data, setData] = useState({
    id: null,
    name: '',
    acronym: '',
    active: 0
  });

  const [costTiers, setCostTiers] = useState([]);

  const getData = () => {
    api
      .get(`provider/${id}`)
      .then((res) => {
        setData({
          id: res.data.id,
          name: res.data.name || '',
          acronym: res.data.acronym || '',
          active: res.data.active ?? 0
        });
        const costsObj = res.data.costs || {};
        const tiers = Object.entries(costsObj).map(([tier, values]) => ({
          tier,
          hit: values?.hit ?? 0,
          gb_s: values?.gb_s ?? 0,
          vcpu_s: values?.vcpu_s ?? 0
        }));
        setCostTiers(tiers);
      })
      .catch((e) => {
        props.showMessageError(`Request failed ${e}`);
      });
  };

  useEffect(() => {
    if (id) {
      getData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleAddTier = () => {
    setCostTiers((prev) => [...prev, { tier: '', hit: 0, gb_s: 0, vcpu_s: 0 }]);
  };

  const handleRemoveTier = (index) => {
    setCostTiers((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleTierChange = (index, field, value) => {
    setCostTiers((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const RegisterSchema = Yup.object().shape({
    name: Yup.string().required('Name required').max(255, 'Too Long!'),
    acronym: Yup.string().required('Acronym required').max(20, 'Too Long!')
  });

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: data,
    validationSchema: RegisterSchema,
    onSubmit: (formData) => {
      const costsPayload = {};
      costTiers.forEach((item) => {
        const key = (item.tier || '').trim();
        if (key) {
          costsPayload[key] = {
            hit: Number(item.hit) || 0,
            gb_s: Number(item.gb_s) || 0,
            vcpu_s: Number(item.vcpu_s) || 0
          };
        }
      });

      const payload = {
        name: formData.name,
        acronym: formData.acronym,
        active: formData.active,
        costs: Object.keys(costsPayload).length > 0 ? costsPayload : null
      };

      if (formData.id) {
        api.put(`provider/${formData.id}`, payload).then((res) => {
          if (!res) {
            props.showMessageError('Failed to update provider.');
            return;
          }
          props.showMessageSuccess('Provider updated!');
          navigate('/dashboard/providers', { replace: true });
        });
      } else {
        api.post('provider', payload).then((res) => {
          if (!res) {
            props.showMessageError('Failed to create provider.');
            return;
          }
          props.showMessageSuccess('Provider created!');
          navigate('/dashboard/providers');
        });
      }
    }
  });

  const { errors, touched, handleSubmit, isSubmitting, getFieldProps } = formik;

  return (
    <Page title="Form Provider | Orama Framework">
      <Container>
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={5}>
          <PageTitle section="providers">{operation} Provider</PageTitle>
        </Stack>
        <Card>
          <CardContent>
            <FormikProvider value={formik}>
              <Form autoComplete="off" noValidate onSubmit={handleSubmit}>
                <Stack spacing={3}>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                    <TextField
                      InputLabelProps={{ shrink: true }}
                      fullWidth
                      autoComplete="name"
                      type="text"
                      label="Name"
                      {...getFieldProps('name')}
                      error={Boolean(touched.name && errors.name)}
                      helperText={touched.name && errors.name}
                    />

                    <TextField
                      InputLabelProps={{ shrink: true }}
                      fullWidth
                      autoComplete="acronym"
                      type="text"
                      label="Acronym"
                      {...getFieldProps('acronym')}
                      error={Boolean(touched.acronym && errors.acronym)}
                      helperText={touched.acronym && errors.acronym}
                    />

                    <TextField
                      select
                      InputLabelProps={{ shrink: true }}
                      fullWidth
                      autoComplete="active"
                      label="Active"
                      {...getFieldProps('active')}
                      error={Boolean(touched.active && errors.active)}
                      helperText={touched.active && errors.active}
                    >
                      <MenuItem value="1">Yes</MenuItem>
                      <MenuItem value="0">No</MenuItem>
                    </TextField>
                  </Stack>

                  <Divider />

                  <Stack spacing={2}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between">
                      <Box>
                        <Typography variant="h6">Pricing Model</Typography>
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                          Configure cost tiers/regions used for execution cost estimation.
                        </Typography>
                      </Box>
                      <Button
                        variant="outlined"
                        color="primary"
                        startIcon={<Icon icon={plusFill} />}
                        onClick={handleAddTier}
                      >
                        Add Tier
                      </Button>
                    </Stack>

                    {costTiers.length === 0 ? (
                      <Typography variant="body2" sx={{ color: 'text.secondary', py: 1 }}>
                        No pricing tiers configured.
                      </Typography>
                    ) : (
                      costTiers.map((item, index) => (
                        <Stack
                          key={index}
                          direction={{ xs: 'column', md: 'row' }}
                          spacing={2}
                          alignItems={{ md: 'center' }}
                        >
                          <TextField
                            fullWidth
                            label="Tier / Region"
                            placeholder="e.g. tier-1"
                            value={item.tier}
                            onChange={(e) => handleTierChange(index, 'tier', e.target.value)}
                            InputLabelProps={{ shrink: true }}
                          />
                          <TextField
                            fullWidth
                            type="number"
                            label="Cost per Hit ($)"
                            value={item.hit}
                            onChange={(e) => handleTierChange(index, 'hit', e.target.value)}
                            inputProps={{ step: 'any', min: 0 }}
                            InputLabelProps={{ shrink: true }}
                          />
                          <TextField
                            fullWidth
                            type="number"
                            label="Cost per GB-s ($)"
                            value={item.gb_s}
                            onChange={(e) => handleTierChange(index, 'gb_s', e.target.value)}
                            inputProps={{ step: 'any', min: 0 }}
                            InputLabelProps={{ shrink: true }}
                          />
                          <TextField
                            fullWidth
                            type="number"
                            label="Cost per vCPU-s ($)"
                            value={item.vcpu_s}
                            onChange={(e) => handleTierChange(index, 'vcpu_s', e.target.value)}
                            inputProps={{ step: 'any', min: 0 }}
                            InputLabelProps={{ shrink: true }}
                          />
                          <Tooltip title="Remove tier" arrow>
                            <IconButton
                              color="error"
                              onClick={() => handleRemoveTier(index)}
                              sx={{ flexShrink: 0 }}
                            >
                              <Icon icon={trash2Outline} width={20} height={20} />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      ))
                    )}
                  </Stack>

                  <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <LoadingButton
                      size="large"
                      type="submit"
                      variant="contained"
                      loading={isSubmitting}
                      startIcon={<Icon icon={checkmarkFill} />}
                      sx={{ minWidth: 160 }}
                    >
                      Save
                    </LoadingButton>
                  </Box>
                </Stack>
              </Form>
            </FormikProvider>
          </CardContent>
        </Card>
        <Box mt={3}>
          <Button
            variant="contained"
            component={RouterLink}
            to="/dashboard/providers"
            color="primary"
            startIcon={<Icon icon={arrowBackOutline} />}
          >
            Back
          </Button>
        </Box>
      </Container>
    </Page>
  );
};

export default withSnackbar(ProviderForm);
