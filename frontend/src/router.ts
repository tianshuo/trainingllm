import { createRouter, createWebHistory } from 'vue-router'
import { authState } from './auth'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('./views/LoginView.vue'),
    },
    {
      path: '/learn',
      name: 'learn',
      component: () => import('./views/LearnerView.vue'),
      meta: { requiresAuth: true, role: 'learner' },
    },
    {
      path: '/admin',
      name: 'admin',
      component: () => import('./views/AdminView.vue'),
      meta: { requiresAuth: true, role: 'admin' },
    },
    {
      path: '/admin/editor',
      name: 'editor',
      component: () => import('./views/EditorView.vue'),
      meta: { requiresAuth: true, role: 'admin' },
    },
    {
      path: '/',
      redirect: '/login',
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/login',
    },
  ],
})

router.beforeEach((to, _from, next) => {
  const auth = authState.value

  if (to.meta.requiresAuth && !auth) {
    return next('/login')
  }

  if (to.meta.role === 'admin' && auth?.type !== 'admin') {
    return next('/login')
  }

  if (to.meta.role === 'learner' && auth?.type !== 'learner') {
    return next('/login')
  }

  // If logged in and going to login, redirect to appropriate page
  if (to.path === '/login' && auth) {
    return next(auth.type === 'admin' ? '/admin' : '/learn')
  }

  next()
})

export default router
