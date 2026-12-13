import * as Yup from 'yup';
import { useState, useEffect } from 'react';
import { Icon } from '@iconify/react';
import { useFormik, Form, FormikProvider } from 'formik';
import arrowBackOutline from '@iconify/icons-eva/arrow-back-outline';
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
        Box
} from '@mui/material';
import { LoadingButton } from '@mui/lab';
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import JsonParametersEditor from '../../components/JsonParametersEditor';
import {api} from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';

// ----------------------------------------------------------------------

const UseCaseForm = (props)=> {
  const [control, setControl] = useState(true)
  const navigate = useNavigate()
  const {id} = useParams()
  const operation = (id) ? "Update" : "Create"
  const [data, setData] = useState({
      id:null,
      name:'',
      acronym:'',
      type:'other',
      id_usecase_type:'',
      active:0,
      id_provider:'',
      provisionable:0,
      parameters:'{}',
      urls:'{}',
  })
  const [providers, setProviders] = useState([])
  const [usecaseTypes, setUsecaseTypes] = useState([])

  const getProviders = () =>{
    const params = {size:100,active:1}
    api.list('provider','backend',params).then(res=>{
        setProviders(res.data.data)
    }).catch(e=>{
        props.showMessageError(`Request failed ${e}`)
      })
  }

  const getUsecaseTypes = () =>{
    api.list('usecaseType','backend',{size:100,active:1}).then(res=>{
        setUsecaseTypes(res.data?.data || [])
    }).catch(()=>{})
  }

  const getData = () =>{
    api.get(`usecase/${id}`).then(res=>{
        res.data.urls = (res.data.urls) ? JSON.stringify(res.data.urls, null, 2) : '{}' 
        res.data.parameters = (res.data.parameters) ? JSON.stringify(res.data.parameters, null, 2) : '{}' 
        setData(res.data)
    }).catch(e=>{
        props.showMessageError(`Request failed ${e}`)
      })
  }

  useEffect(() => {
    getProviders()
    getUsecaseTypes()
    if (id){
        getData()
    }
  },[control]); 
  
  const RegisterSchema = Yup.object().shape({
    name: Yup.string().required('Name required').max(500, 'Too Long!'),
    acronym: Yup.string().required('Acronym required').max(20, 'Too Long!'),
    id_provider: Yup.number().required('Provider required'),
    parameters: Yup.string()
      .nullable()
      .test('valid-json', 'Invalid JSON format', (value) => {
        if (!value || !value.trim()) return true;
        try {
          JSON.parse(value);
          return true;
        } catch {
          return false;
        }
      }),
    urls: Yup.string()
      .nullable()
      .test('valid-json', 'Invalid JSON format', (value) => {
        if (!value || !value.trim()) return true;
        try {
          JSON.parse(value);
          return true;
        } catch {
          return false;
        }
      })
  });

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: data,
    validationSchema: RegisterSchema,
    onSubmit: (data) => {
        const payload = {
            name:data.name,
            acronym:data.acronym,
            id_usecase_type: data.id_usecase_type ? Number(data.id_usecase_type) : null,
            type:data.type || 'other',
            active:data.active,
            id_provider:data.id_provider,
            provisionable:data.provisionable,
            parameters: data.parameters && data.parameters.trim() ? JSON.parse(data.parameters) : {},
            urls: data.urls && data.urls.trim() ? JSON.parse(data.urls) : null
        }
        if(data.id){
            api.put(`usecase/${data.id}`,payload).then(res=>{
                props.showMessageSuccess("Use Case updated!")
                navigate('/dashboard/usecases', { replace: true })
            }).catch(err=>{
                props.showMessageError(`Error: ${err}`)
            })
        } else {
            api.post(`usecase`,payload).then(res=>{
                props.showMessageSuccess("Use Case created!")
                navigate('/dashboard/usecases')
            }).catch(err=>{
                props.showMessageError(`Error: ${err}`)
            })
        }
    }
  });

  const { errors, touched, handleSubmit, isSubmitting, getFieldProps } = formik;

  return (
    <Page title="Form Use Case | Orama Framework">
        <Container>
            <Stack direction="row" alignItems="center" justifyContent="space-between" mb={5}>
                <PageTitle section="usecases">
                {operation} Use Case
                </PageTitle>
            </Stack>
            <Card>
                <CardContent>
                    <FormikProvider value={formik}>
                        <Form autoComplete="off" noValidate onSubmit={handleSubmit}>
                            <Stack spacing={3}>
                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                                    <TextField
                                        InputLabelProps={{ shrink: true }} 
                                        select
                                        fullWidth
                                        autoComplete="id_provider"
                                        type="number"
                                        label="Provider"
                                        {...getFieldProps('id_provider')}
                                        error={Boolean(touched.id_provider && errors.id_provider)}
                                        helperText={touched.id_provider && errors.id_provider}
                                    >
                                        {(providers.map((provider,idx)=>(
                                            <MenuItem value={provider.id} key={idx}>{provider.name}</MenuItem>  
                                        )))}    
                                    </TextField>  
                                    <TextField
                                        InputLabelProps={{ shrink: true }} 
                                        fullWidth
                                        autoComplete="name"
                                        type="string"
                                        label="Name"
                                        {...getFieldProps('name')}
                                        error={Boolean(touched.name && errors.name)}
                                        helperText={touched.name && errors.name}
                                    />
                                </Stack>
                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                                        
                                    <TextField
                                        InputLabelProps={{ shrink: true }} 
                                        fullWidth
                                        autoComplete="acronym"
                                        type="string"
                                        label="Acronym"
                                        {...getFieldProps('acronym')}
                                        error={Boolean(touched.acronym && errors.acronym)}
                                        helperText={touched.acronym && errors.acronym}
                                    />

                                    <TextField
                                        select
                                        InputLabelProps={{ shrink: true }} 
                                        fullWidth
                                        label="Use Case Type"
                                        {...getFieldProps('id_usecase_type')}
                                    >
                                        {usecaseTypes.map((ut) => (
                                            <MenuItem key={ut.id} value={ut.id}>{ut.name}</MenuItem>
                                        ))}
                                    </TextField>

                                    <TextField
                                        select
                                        InputLabelProps={{ shrink: true }} 
                                        fullWidth
                                        autoComplete="provisionable"
                                        type="string"
                                        label="Provisionable"
                                        {...getFieldProps('provisionable')}
                                        error={Boolean(touched.provisionable && errors.provisionable)}
                                        helperText={touched.provisionable && errors.provisionable}
                                    >
                                        <MenuItem value="1">Yes</MenuItem>
                                        <MenuItem value="0">No</MenuItem>
                                    </TextField>

                                    <TextField
                                        select
                                        InputLabelProps={{ shrink: true }} 
                                        fullWidth
                                        autoComplete="active"
                                        type="string"
                                        label="Active"
                                        {...getFieldProps('active')}
                                        error={Boolean(touched.active && errors.active)}
                                        helperText={touched.active && errors.active}
                                    >
                                        <MenuItem value="1">Yes</MenuItem>
                                        <MenuItem value="0">No</MenuItem>
                                    </TextField>
                                </Stack>
                                <JsonParametersEditor
                                    name="usecase-parameters-editor"
                                    value={formik.values.parameters || ''}
                                    onChange={(val) => formik.setFieldValue('parameters', val)}
                                    onBlur={() => formik.setFieldTouched('parameters', true)}
                                    error={touched.parameters ? errors.parameters : null}
                                />
                                {((parseInt(data.provisionable,10) === 0 && parseInt(formik.values.provisionable,10) === 0) || parseInt(formik.values.provisionable,10) === 0)&&(
                                    <JsonParametersEditor
                                        name="usecase-urls-editor"
                                        label="URLs (JSON)"
                                        value={formik.values.urls || ''}
                                        onChange={(val) => formik.setFieldValue('urls', val)}
                                        onBlur={() => formik.setFieldTouched('urls', true)}
                                        error={touched.urls ? errors.urls : null}
                                    />
                                )}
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
                    to="/dashboard/usecases"
                    color="primary"
                    startIcon={<Icon icon={arrowBackOutline} />}
                >
                    Back
                </Button>
            </Box>
        </Container>
        
    </Page>
  );
}
export default withSnackbar(UseCaseForm)